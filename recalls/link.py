"""Find notices from different regulators that describe the same product.

1. Block: propose pairs that share a barcode, an Amazon ID, a rare model number, or similar wording.
2. Score: a logistic regression on text and identifier features. It learns from pairs the regulators
   linked themselves (US and Canadian notices cite each other).
3. Cluster: merge pairs from the most to the least certain, refusing merges the evidence does not support.

Publication dates and stated unit counts are never features. Dates would bias the lags measured
afterwards. Unit counts are kept back as an independent check of the matches.
"""

import re
from collections import Counter, defaultdict
from functools import lru_cache
from itertools import combinations

import numpy as np
import pandas as pd
from rapidfuzz import fuzz
from scipy import sparse
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from recalls.text import plain

REGULATORS = ["US", "CA", "EU", "UK"]
NEIGHBOURS = 8
MIN_COSINE = 0.18
MAX_MODEL_NOTICES = 12
#: Two notices more than five years apart are not proposed. Longer lags cannot be seen.
MAX_YEARS = 5
#: Share of the maximum word rarity above which one shared word is distinctive (about 1 notice in 3,000).
RARE_WORD = 0.8
#: Notices compared at a time. Small, so the whole run fits in about 2 GB.
CHUNK = 200
#: Days without any notice that can separate two recalls of the same product.
ROUND_GAP = 120
MIN_GROUP_SCORE = 0.4

NOISE = set(
    "recall recalls recalled recalling due to hazard hazards risk of the and a an in for by with from sold exclusively "
    "at on various re announced reannounces expanded expands product products serious injury death violation federal "
    "warns consumers immediately stop using because alert urgent via amazon ebay temu shein aliexpress com www ltd inc llc "
    "co corp company limited manufactured imported distributed injuries burn fire fall laceration choking shock electric "
    "electrical chemical strangulation suffocation entrapment poisoning ban standard standards mandatory violations "
    "branded brand unknown posing may can that this or is are safety model models health labelling improper lack".split()
)

FEATURES = [
    "same_gtin", "same_asin", "same_model", "model_conflict", "name_cosine", "char_cosine", "body_cosine",
    "brand_ratio", "brand_found", "name_ratio", "hazard_overlap", "rare_shared_word",
]  # fmt: skip


def name_text(n) -> str:
    words = plain(" ".join([n.title or "", n.product or "", n.brand or ""])).split()
    return " ".join(dict.fromkeys(w for w in words if w not in NOISE))


def body_text(n) -> str:
    return " ".join(w for w in plain(f"{n.product} {n.brand} {' '.join(n.firms)} {n.description}").split() if w not in NOISE)


def prepare(notices: pd.DataFrame) -> pd.DataFrame:
    notices = notices.sort_values(["date", "id"]).reset_index(drop=True)
    notices["name_text"] = [name_text(n) for n in notices.itertuples()]
    notices["body_text"] = [body_text(n) for n in notices.itertuples()]
    notices["brands"] = [
        [b for b in dict.fromkeys(plain(x) for x in [n.brand, *n.firms]) if len(b) > 2 and b not in NOISE]
        for n in notices.itertuples()
    ]
    notices["day"] = pd.to_datetime(notices.date).map(pd.Timestamp.toordinal)
    return notices


class Matcher:
    def __init__(self, notices: pd.DataFrame):
        self.n = notices
        words = dict(token_pattern=r"\S+", sublinear_tf=True, min_df=1, dtype=np.float32)
        self.names = TfidfVectorizer(**words)
        self.N = self.names.fit_transform(notices.name_text)
        self.C = TfidfVectorizer(
            analyzer="char_wb", ngram_range=(3, 4), sublinear_tf=True, min_df=2, dtype=np.float32
        ).fit_transform(notices.name_text)
        self.B = TfidfVectorizer(token_pattern=r"\S+", sublinear_tf=True, min_df=2, max_df=0.1, dtype=np.float32).fit_transform(
            notices.body_text
        )
        self.idf = dict(zip(self.names.get_feature_names_out(), self.names.idf_, strict=True))
        self.model_count = Counter(m for ms in notices.models for m in set(ms))
        self.sets = {c: [set(v) for v in notices[c]] for c in ("gtins", "asins", "models", "hazards")}
        self.words = [set(t.split()) for t in notices.name_text]

    def candidates(self) -> pd.DataFrame:
        pairs: set[tuple[int, int]] = set()
        regulator, day = self.n.regulator.to_numpy(), self.n.day.to_numpy()
        for column, limit in (("gtins", 40), ("asins", 40), ("models", MAX_MODEL_NOTICES)):
            holders = defaultdict(list)
            for i, values in enumerate(self.sets[column]):
                for value in values:
                    holders[value].append(i)
            for rows in holders.values():
                if 1 < len(rows) <= limit:
                    pairs.update(p for p in combinations(rows, 2) if regulator[p[0]] != regulator[p[1]])
        mix = sparse.hstack([self.N, self.B * 0.6]).tocsr()
        index = {r: np.flatnonzero(regulator == r) for r in REGULATORS}
        for a, b in combinations(REGULATORS, 2):
            right = mix[index[b]].T.tocsc()
            for start in range(0, len(index[a]), CHUNK):
                left = index[a][start : start + CHUNK]
                scores = (mix[left] @ right).toarray() / 1.36
                scores[np.abs(day[left][:, None] - day[index[b]][None, :]) > MAX_YEARS * 366] = 0
                k = min(NEIGHBOURS, scores.shape[1])
                top = np.argpartition(-scores, k - 1, axis=1)[:, :k]
                for row, columns in enumerate(top):
                    for column in columns[scores[row, columns] >= MIN_COSINE]:
                        i, j = left[row], index[b][column]
                        pairs.add((min(i, j), max(i, j)))
        out = pd.DataFrame(sorted(pairs), columns=["i", "j"])
        return out[np.abs(day[out.i] - day[out.j]) <= MAX_YEARS * 366].reset_index(drop=True)

    def features(self, pairs: pd.DataFrame) -> np.ndarray:
        i, j = pairs.i.to_numpy(), pairs.j.to_numpy()

        def cosine(matrix) -> np.ndarray:
            return np.asarray(matrix[i].multiply(matrix[j]).sum(axis=1)).ravel()

        rows, n = [], self.n
        brands, names, bodies = n.brands.tolist(), n.name_text.tolist(), n.body_text.tolist()
        ratio = lru_cache(maxsize=None)(fuzz.ratio)
        for a, b in zip(i, j, strict=True):
            models = self.sets["models"][a] & self.sets["models"][b]
            # A model number shared by many notices is a plug type or a standard, not a product.
            shared = max((1 / max(1, self.model_count[m] - 1) ** 0.5 for m in models), default=0.0)
            conflict = not models and bool(self.sets["models"][a]) and bool(self.sets["models"][b])
            found = any(f" {x} " in f" {bodies[b]} {names[b]} " for x in brands[a]) + any(
                f" {x} " in f" {bodies[a]} {names[a]} " for x in brands[b])  # fmt: skip
            hazard_union = self.sets["hazards"][a] | self.sets["hazards"][b]
            common = self.words[a] & self.words[b]
            rows.append((
                bool(self.sets["gtins"][a] & self.sets["gtins"][b]), bool(self.sets["asins"][a] & self.sets["asins"][b]),
                shared, conflict,
                max((ratio(x, y) for x in brands[a] for y in brands[b]), default=0) / 100, found / 2,
                fuzz.token_set_ratio(names[a], names[b]) / 100,
                len(self.sets["hazards"][a] & self.sets["hazards"][b]) / len(hazard_union) if hazard_union else 0,
                max((self.idf[w] for w in common if not w.isdigit()), default=0) / 11,
            ))  # fmt: skip
        r = np.array(rows, dtype=float).reshape(-1, 9)
        return np.column_stack([r[:, :4], cosine(self.N), cosine(self.C), cosine(self.B), r[:, 4:]])


def anchored(X: np.ndarray) -> np.ndarray:
    """Whether a pair shares something that names a product: an identifier, a brand, or a rare word.

    Without this, two unbranded '4.4 m telescopic ladders' score as high as a real match.
    """
    f = dict(zip(FEATURES, X.T, strict=True))
    return (
        (f["same_gtin"] > 0) | (f["same_asin"] > 0) | (f["same_model"] >= 0.5)
        | (f["brand_ratio"] >= 0.88) | (f["brand_found"] > 0) | (f["rare_shared_word"] >= RARE_WORD)
    )  # fmt: skip


def notice_number(url: str) -> str | None:
    """The Canadian notice number inside an old healthycanadians.gc.ca address: '.../2012/14984r-eng.php'."""
    match = re.search(r"healthycanadians\.gc\.ca/\S*?/(\d+)[a-z]?-(?:eng|fra)", url)
    return f"RA-{match.group(1)}" if match else None


def slug(url: str) -> str:
    return re.sub(r"[^a-z0-9]", "", url.lower().split("?")[0].rstrip("/").rsplit("/", 1)[-1])


def declared(notices: pd.DataFrame) -> set[tuple[int, int]]:
    """Pairs of notices that link to each other on the regulators' own pages."""
    ca = notices[notices.regulator == "CA"]
    us = notices[notices.regulator == "US"]
    by_number = dict(zip(ca.ref, ca.index, strict=True))
    by_ca_slug = {slug(u): i for i, u in ca.url.items()}
    by_us_slug = {slug(u): i for i, u in us.url.items()}
    pairs = set()
    for i, links in us.links.items():
        for url in links:
            j = by_number.get(notice_number(url)) if "healthycanadians" in url else by_ca_slug.get(slug(url))
            if j is not None:
                pairs.add((min(i, j), max(i, j)))
    for j, links in ca.links.items():
        for url in links:
            i = by_us_slug.get(slug(url))
            if i is not None:
                pairs.add((min(i, j), max(i, j)))
    return pairs


def training_pairs(notices: pd.DataFrame, pairs: pd.DataFrame, known: set) -> tuple[np.ndarray, np.ndarray]:
    """Rows of `pairs` with a trustworthy label: every US/CA candidate of a notice with a declared link."""
    linked = {i for p in known for i in p}
    regulator = notices.regulator.to_numpy()
    keys = list(zip(pairs.i, pairs.j, strict=True))
    use = np.array(
        [{regulator[a], regulator[b]} == {"US", "CA"} and (a in linked and b in linked or (a, b) in known) for a, b in keys]
    )
    return np.flatnonzero(use), np.array([k in known for k in keys])[use]


class Scorer:
    """Two versions of the same model, trained on the same declared US/CA links.

    US and Canadian notices are often one joint press release, so shared body text is their best clue.
    EU and UK notices are written separately and briefly. Pairs with either of them are scored by a version
    that never saw the body text.
    """

    def __init__(self, X: np.ndarray, y: np.ndarray):
        self.short = [k for k, f in enumerate(FEATURES) if f != "body_cosine"]
        self.joint, self.separate = fit(X, y), fit(X[:, self.short], y)

    def score(self, X: np.ndarray, us_ca: np.ndarray) -> np.ndarray:
        return np.where(us_ca, self.joint.predict_proba(X)[:, 1], self.separate.predict_proba(X[:, self.short])[:, 1])


def fit(X: np.ndarray, y: np.ndarray):
    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
    return model.fit(X, y)


def cluster(regulator: np.ndarray, pairs: pd.DataFrame, threshold: float, fixed: set = frozenset()) -> np.ndarray:
    """Greedy average-link clustering over scored cross-regulator pairs.

    Merging needs a mean score of MIN_GROUP_SCORE over all cross-regulator pairs between two groups (0 for
    a pair never proposed), so one accidental match cannot chain two products together. Declared links
    always merge.
    """
    count = len(regulator)
    group = list(range(count))
    members = {i: [i] for i in range(count)}
    score = {(i, j): s for i, j, s in zip(pairs.i, pairs.j, pairs.score, strict=True)}
    score.update({p: 1.0 for p in fixed})
    for (i, j), s in sorted(score.items(), key=lambda x: (-x[1], x[0])):
        if s < threshold:
            break
        a, b = group[i], group[j]
        if a == b:
            continue
        between = [score.get((min(x, y), max(x, y)), 0) for x in members[a] for y in members[b] if regulator[x] != regulator[y]]
        if (i, j) not in fixed and np.mean(between) < MIN_GROUP_SCORE:
            continue
        for x in members[b]:
            group[x] = a
        members[a] += members.pop(b)
    return np.array(group)


def split_rounds(group: np.ndarray, regulator: np.ndarray, day: np.ndarray, gap: int = ROUND_GAP) -> np.ndarray:
    """Give a second recall of the same product its own group when it brings in a new regulator.

    If the US recalls a transceiver in 2023 and again in 2025, and the UK joins the second time, the UK did
    not take two years to follow. A group is cut after a quiet spell when a regulator from before it acts
    again together with one that had not acted yet.
    """
    group = group.copy()
    members = defaultdict(list)
    for i in np.argsort(day, kind="stable"):
        members[group[i]].append(int(i))
    for rows in members.values():
        start = 0
        for k in range(1, len(rows)):
            if day[rows[k]] - day[rows[k - 1]] <= gap:
                continue
            before = {regulator[i] for i in rows[start:k]}
            end = next((m for m in range(k + 1, len(rows)) if day[rows[m]] - day[rows[m - 1]] > gap), len(rows))
            after = {regulator[i] for i in rows[k:end]}
            if before & after and after - before:
                start = k
                group[rows[k:]] = rows[k]
    return group
