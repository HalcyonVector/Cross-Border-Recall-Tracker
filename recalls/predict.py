"""Will another regulator follow, and when?

Every product not yet recalled elsewhere is an open case, not a "no". The model is a discrete-time
hazard: time since the first notice is cut into intervals, and a logistic regression estimates the chance
of a follow-up in each interval given none so far. Open cases count only for the intervals they have
lived through.
"""

from collections import defaultdict

import numpy as np
import pandas as pd
from scipy import sparse
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import MaxAbsScaler

from recalls.lags import REGULATORS, kaplan_meier
from recalls.text import HAZARDS

EDGES = [0, 7, 30, 90, 180, 365, 730]
HORIZONS = [30, 90, 365]


def add_history(cases: pd.DataFrame, notices: pd.DataFrame) -> pd.DataFrame:
    """Count what was already known about the brand on the day: notices in the target market, and past follow-ups."""
    seen = defaultdict(list)
    for r in notices.sort_values("day").itertuples():
        for brand in r.brands[:1]:
            seen[(brand, r.regulator)].append(r.day)
    followed = defaultdict(list)
    for r in cases[cases.event].itertuples():
        if r.brand:
            followed[(r.brand, r.target)].append(r.day + r.time)
    there, before = [], []
    for r in cases.itertuples():
        there.append(sum(d < r.day for d in seen.get((r.brand, r.target), ())) if r.brand else 0)
        before.append(sum(d < r.day for d in followed.get((r.brand, r.target), ())) if r.brand else 0)
    return cases.assign(brand_there=there, brand_followed=before, branded=cases.brand.map(bool))


def design(cases: pd.DataFrame) -> pd.DataFrame:
    """Everything here is known on the day of the first notice."""
    acted = {a: cases.leaders.str.contains(a) for a in REGULATORS}
    X = {f"pair {a}>{b}": acted[a] & (cases.target == b) for a in REGULATORS for b in REGULATORS if a != b}
    for g in ("Toys", "Children's products", "Cosmetics", "Clothing and jewellery", "Protective gear", "Sports and outdoors",
              "Electrical and electronics", "Chemicals", "Tools and machinery", "Home and furniture"):  # fmt: skip
        X[f"group {g}"] = cases.group == g
    for h in HAZARDS:
        X[f"hazard {h}"] = cases.hazards.map(lambda hs, h=h: h in hs)
    for o in ("China", "North America", "Europe", "Other Asia"):
        X[f"origin {o}"] = cases.origin == o
    X["sold there, says the notice"] = cases.sold_there
    # A notice naming only its home market is evidence too, but only US and Canadian notices state sales.
    X["sales stated, not there"] = ~cases.sold_there & cases.leader.isin(["US", "CA"]) & cases.target.isin(["US", "CA"])
    X["brand recalled there before (log)"] = np.log1p(cases.brand_there)
    X["brand followed there before (log)"] = np.log1p(cases.brand_followed)
    X["branded"], X["barcode"], X["model"], X["online"] = cases.branded, cases.barcode, cases.model, cases.online
    X["others on day one"] = cases.already - 1
    return pd.DataFrame(X, index=cases.index).astype(float)


def with_step(X: sparse.csr_matrix, k: int) -> sparse.csr_matrix:
    """Add the columns that say which interval a row is about."""
    step = np.zeros(len(EDGES) - 1)
    step[k] = 1
    return sparse.hstack([X, sparse.csr_matrix(np.tile(step, (X.shape[0], 1)))], format="csr")


def expand(X: sparse.csr_matrix, time: np.ndarray, event: np.ndarray) -> tuple[sparse.csr_matrix, np.ndarray]:
    """One row per case and interval survived into, labelled with whether the follow-up came in it."""
    blocks, labels = [], []
    for k in range(len(EDGES) - 1):
        low, high = EDGES[k], EDGES[k + 1]
        hit = event & (time > low) & (time <= high)
        use = hit | (time > high) | ((time == high) & ~event)
        blocks.append(with_step(X[use], k))
        labels.append(hit[use])
    return sparse.vstack(blocks, format="csr"), np.concatenate(labels)


class FollowOn:
    """The average of a logistic hazard model and the plain follow-up rate of each pair of regulators.

    Follow-ups are rare, so the logistic model alone is noisy. On 2024, held back for this choice, the
    average ranked and calibrated better than either part.
    """

    def fit(self, cases: pd.DataFrame) -> "FollowOn":
        X = design(cases)
        self.columns = list(X.columns)
        Z, y = expand(sparse.csr_matrix(X.to_numpy()), cases.time.to_numpy(), cases.event.to_numpy(dtype=bool))
        self.model = make_pipeline(MaxAbsScaler(), LogisticRegression(max_iter=3000)).fit(Z, y)
        self.rates = pair_rates(cases, EDGES[1:])
        return self

    def survival(self, cases: pd.DataFrame) -> np.ndarray:
        """Chance that the target has still not acted at each edge, one row per case."""
        X = sparse.csr_matrix(design(cases).to_numpy())
        hazard = np.column_stack([self.model.predict_proba(with_step(X, k))[:, 1] for k in range(len(EDGES) - 1)])
        pair = 1 - rates_for(cases, self.rates, EDGES[1:])
        return np.column_stack([np.ones(len(cases)), (np.cumprod(1 - hazard, axis=1) + pair) / 2])

    def chance(self, cases: pd.DataFrame, horizons=HORIZONS, age: np.ndarray | None = None) -> pd.DataFrame:
        """Chance of a follow-up by each horizon, given none in the first `age` days. Blank once a horizon has passed."""
        steps = np.log(self.survival(cases))
        age = np.zeros(len(cases)) if age is None else np.asarray(age, dtype=float)

        def log_survival(day: np.ndarray) -> np.ndarray:
            return np.array([np.interp(d, EDGES, row) for d, row in zip(day, steps, strict=True)])

        so_far = log_survival(age)
        out = {h: np.where(h > age, 1 - np.exp(log_survival(np.full(len(cases), h)) - so_far), np.nan) for h in horizons}
        return pd.DataFrame(out, index=cases.index)


def as_of(cases: pd.DataFrame, cutoff: int) -> pd.DataFrame:
    """The same cases as they looked on an earlier day: later follow-ups have not happened yet."""
    c = cases[cases.day < cutoff].copy()
    late = c.day + c.time > cutoff
    c.loc[late, "event"] = False
    c.loc[late, "time"] = cutoff - c.loc[late, "day"]
    return c


def pair_rates(train: pd.DataFrame, horizons: list[int]) -> dict[str, np.ndarray]:
    """Kaplan-Meier share by each horizon for each set of leaders and target, ignoring everything else."""
    groups = [*train.groupby(train.leaders + ">" + train.target), *train.groupby(">" + train.target)]
    rates = {k: kaplan_meier(g.time.to_numpy(), g.event.to_numpy(), horizons) for k, g in groups if len(g) >= 30}
    return {k: np.array([v[h] for h in horizons]) for k, v in rates.items()}


def rates_for(cases: pd.DataFrame, rates: dict[str, np.ndarray], horizons: list[int]) -> np.ndarray:
    """Look up each case, falling back to the target's overall rate for a rare set of leaders."""
    none = np.zeros(len(horizons))
    return np.array([rates.get(f"{a}>{b}", rates.get(f">{b}", none)) for a, b in zip(cases.leaders, cases.target, strict=True)])


def evaluate(cases: pd.DataFrame, cutoff: int, today: int) -> dict:
    """Train on what was known at the cutoff, test on products first recalled after it."""
    train = as_of(cases, cutoff)
    model = FollowOn().fit(train)
    report = {"train": len(train), "horizons": {}}
    for horizon in HORIZONS:
        test = cases[(cases.day >= cutoff) & (cases.day + horizon <= today)]
        truth = (test.event & (test.time <= horizon)).to_numpy()
        base = rates_for(test, pair_rates(train, [horizon]), [horizon])[:, 0]
        ours = model.chance(test)[horizon].to_numpy()
        ranked = np.argsort(-ours, kind="stable")
        bins = [
            {"predicted": float(ours[part].mean()), "actual": float(truth[part].mean()), "n": len(part)}
            for part in (ranked[a:b] for a, b in ((0, 100), (100, 300), (300, 1000), (1000, 3000), (3000, len(ranked))))
            if len(part)
        ]
        report["horizons"][horizon] = {
            "n": len(test), "followed": int(truth.sum()),
            "auc": float(roc_auc_score(truth, ours)), "auc_baseline": float(roc_auc_score(truth, base)),
            "brier": float(np.mean((ours - truth) ** 2)), "brier_baseline": float(np.mean((base - truth) ** 2)),
            "expected": float(ours.sum()), "bins": bins,
            "top100": int(truth[ranked[:100]].sum()), "top100_baseline": int(truth[np.argsort(-base, kind="stable")[:100]].sum()),
        }  # fmt: skip
    return report
