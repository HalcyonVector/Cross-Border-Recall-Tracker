"""Work out the findings and write them as JSON for the site and the README."""

import json
import re
from itertools import combinations, permutations
from pathlib import Path

import numpy as np
import pandas as pd

from recalls import lags, log, predict, store
from recalls.lags import REGULATORS, day, wilson
from recalls.text import plain, tidy

OUT = Path("site/src/data")
#: Follow-up shares and timing use products first seen from here on, when all four regulators are in the data.
ALL_FOUR = "2021-01-01"
#: The model is tested on products first recalled from this day, and trained only on what was known before it.
TEST_FROM = "2025-01-01"
#: How far back the site lists open cases.
OPEN_DAYS = 45


def iso(ordinal: float) -> str:
    return pd.Timestamp.fromordinal(int(ordinal)).date().isoformat()


def display_name(n: pd.Series) -> str:
    """A short product name, without the 'recalled due to ...' part of a title."""
    if n.regulator == "US":
        name = tidy((n["product"] or n.title).split(";")[0])
        brand = tidy(n.brand)
        if brand and plain(brand).split()[0] not in plain(name):
            name = f"{brand} {name}"
    elif n.regulator == "CA":
        name = re.split(r"(?i),? (?:is |are |were |was )?(?:being )?recalled\b|\bdue to\b", n.title)[0]
        name = re.sub(r"(?i)^.*?\brecalls? (?:of )?", "", name) or n.title
    elif n.regulator == "EU":
        name = tidy(f"{n.brand} {n['product']}") if n.brand else n.title
    else:
        name = re.sub(r"(?i) (?:sold (?:via|by|on)|\().*$", "", n.title)
    name = re.sub(r"&(?:amp|#0?39|quot);", lambda m: {"&amp;": "&", "&quot;": '"'}.get(m.group(0), "'"), name)
    return name if len(name) <= 90 else name[:88].rsplit(" ", 1)[0] + " ..."


def names(p: pd.Series, n: pd.DataFrame) -> str:
    """Prefer the plainest source: UK titles, then Canadian, US and EU ones."""
    for r in ("UK", "CA", "US", "EU"):
        if not np.isnan(p[f"row_{r}"]):
            return display_name(n.loc[int(p[f"row_{r}"])])
    return ""


def linked_products(run: dict) -> list[dict]:
    n, p = run["notices"], run["products"]
    shown = store.shown_hazards(n)
    out = []
    for _, q in p[p.regulators > 1].sort_values(["day", "product_id"]).iterrows():
        rows = {r: n.loc[int(q[f"row_{r}"])] for r in REGULATORS if not np.isnan(q[f"row_{r}"])}
        out.append({
            "name": names(q, n), "group": q.group, "hazards": shown[int(q.row)][:2],
            "seen": {r: [x.date, x.url] for r, x in rows.items()},
        })  # fmt: skip
    return out


def lag_section(run: dict) -> list[dict]:
    p = run["products"]
    p = p[p.day >= day(ALL_FOUR)]
    out = []
    for a, b in combinations(REGULATORS, 2):
        lag = lags.pair_lags(p, a, b)
        out.append({"a": a, "b": b, **lags.summary(lag), "lags": sorted(lag.tolist())})
    return out


def follow_section(run: dict) -> list[dict]:
    """After a first notice in A, how often has B acted by each horizon? First-day joint notices are counted separately."""
    p, c = run["products"], run["cases"]
    p, c = p[p.day >= day(ALL_FOUR)], c[c.day >= day(ALL_FOUR)]
    out = []
    for a, b in permutations(REGULATORS, 2):
        led = p[p.leaders.str.contains(a) & lags.comparable(p, a, b) & (p.day < run["today"])]
        same = int((led[f"day_{b}"] == led.day).sum())
        g = c[c.leaders.str.contains(a) & (c.target == b) & ~c.group.isin(lags.OUT_OF_SCOPE.get(a, set()))]
        km = lags.kaplan_meier(g.time.to_numpy(), g.event.to_numpy(), [30, 90, 365])
        joint = same / len(led) if len(led) else 0
        out.append(
            {"a": a, "b": b, "led": len(led), "same_day": same, "within": {h: joint + (1 - joint) * v for h, v in km.items()}}
        )
    return out


def stated_market(run: dict) -> dict:
    """Notices that say how many units were sold in the other country, and whether that country has one too.

    These are the only cases where a missing notice can be called a gap: the regulator's own page says the
    product was sold there.
    """
    n, p = run["notices"], run["products"].set_index("product_id")
    out = {}
    for home, other in (("US", "CA"), ("CA", "US")):
        s = n[(n.regulator == home) & (n.day <= run["today"] - 90) & n.units.map(lambda u, o=other: bool((u or {}).get(o)))]
        s = s[~s.group.isin(lags.OUT_OF_SCOPE.get(other, set()))].drop_duplicates("product_id")
        # A link to the other regulator is proof it acted, even if its notice is no longer online.
        marker = r"canad|gc\.ca" if other == "CA" else r"cpsc\.gov"
        cited = s.links.map(lambda ls, m=marker: any(re.search(m, u, re.I) for u in ls))
        when = s.product_id.map(p[f"day_{other}"])
        found = when.notna() | cited
        lag = (when - s.product_id.map(p[f"day_{home}"]))[when.notna()]
        missing = s[~found].copy()
        missing["sold"] = [u[other] for u in missing.units]
        share, low, high = wilson(int(found.sum()), len(s))
        years = s.assign(found=found).groupby(s.date.str[:4]).found.agg(["size", "sum"])
        out[f"{home}>{other}"] = {
            "n": len(s), "found": int(found.sum()), "share": share, "low": low, "high": high,
            "same_day": int((lag == 0).sum()), "same_week": int((lag.abs() <= 7).sum()), "timed": len(lag),
            "later": lags.quantile(lag[lag > 7], 0.5), "later_n": int((lag > 7).sum()),
            "years": {y: [int(r["sum"]), int(r["size"])] for y, r in years.iterrows()},
            "units_missing": int(missing.sold.sum()), "units_all": int(sum(u[other] for u in s.units)),
            "missing": [
                {"name": display_name(r), "date": r.date, "url": r.url, "sold": int(r.sold)}
                for _, r in missing.sort_values("date", ascending=False).iterrows()
            ][:60],
        }  # fmt: skip
    return out


def open_cases(run: dict, cases: pd.DataFrame, chances: pd.DataFrame) -> list[dict]:
    n = run["notices"]
    recent = cases[(cases.day >= run["today"] - OPEN_DAYS) & ~cases.event]
    out = {}
    for c in recent.itertuples():
        r = n.loc[c.row]
        item = out.setdefault(
            c.product_id, {"name": display_name(r), "group": c.group, "by": c.leader, "date": r.date, "url": r.url, "next": {}}
        )
        item["next"][c.target] = round(float(chances.loc[c.Index, 365]), 4)
    ranked = sorted(out.values(), key=lambda x: -max(x["next"].values()))
    return ranked[:150]


def matching(run: dict, labels: pd.DataFrame | None) -> dict:
    from sklearn.model_selection import GroupKFold, cross_val_predict

    from recalls import link
    from recalls.pipeline import THRESHOLD

    n, pairs, X, known = run["notices"], run["pairs"], run["X"], run["known"]
    rows, y = run["train_rows"], run["train_y"]
    # Folds are split by product, so no notice is in both training and test.
    folds = GroupKFold(5).split(X[rows], y, n.product_id.to_numpy()[pairs.i.to_numpy()[rows]])
    held_out = cross_val_predict(link.fit(X[rows], y), X[rows], y, cv=list(folds), method="predict_proba")[:, 1]
    kept = (held_out >= THRESHOLD) & pairs.anchored.to_numpy()[rows]
    checks = unit_checks(run)
    out = {
        "candidates": len(pairs), "declared": len(known),
        "declared_found": int((y & kept).sum()), "precision": float(y[kept].mean()), "recall": float((y & kept).sum() / len(known)),
        "units": checks,
    }  # fmt: skip
    if labels is not None:
        out["read"] = read_check(labels)
    return out


def unit_checks(run: dict) -> dict:
    """Unit counts were never shown to the matcher. Do the first US and Canadian notices agree on them?

    The same check on pairs the regulators linked themselves shows how often true pairs agree, and random
    pairs show how often it happens by chance. Counts within 10% agree, as notices often round them.
    """
    n, pairs, p = run["notices"], run["pairs"], run["products"]
    declared = {frozenset(x) for x in pairs.loc[pairs.declared, ["i", "j"]].to_numpy().tolist()}

    def agrees(a: int, b: int) -> bool | None:
        u, v = n.units[a] or {}, n.units[b] or {}
        shared = [k for k in ("US", "CA") if u.get(k) and v.get(k)]
        return any(abs(u[k] - v[k]) <= 0.1 * max(u[k], v[k]) for k in shared) if shared else None

    near = p[(p.day_US - p.day_CA).abs() <= 60]
    both = [(int(a), int(b)) for a, b in zip(near.row_US, near.row_CA, strict=True)]
    shuffled = np.random.default_rng(0).permutation([b for _, b in both])
    groups = {
        "matched": [agrees(a, b) for a, b in both if frozenset((a, b)) not in declared],
        "declared": [agrees(a, b) for a, b in both if frozenset((a, b)) in declared],
        "random": [agrees(a, int(b)) for (a, _), b in zip(both, shuffled, strict=True)],
    }
    return {k: {"n": sum(x is not None for x in v), "agree": sum(x is True for x in v)} for k, v in groups.items()}


def read_check(labels: pd.DataFrame) -> dict:
    """Precision on a sample of links that was drawn from the matcher and then read side by side.

    "near" holds pairs that scored just under the cut-off. The share that were the same product after all
    shows what the matcher misses.
    """
    linked = labels[labels.kind == "linked"]
    out = {}
    for name, g in [("all", linked), *linked.groupby("pair"), ("near", labels[labels.kind == "near"])]:
        same = int((g.label == "same").sum())
        share, low, high = wilson(same, len(g))
        out[name] = {
            "n": len(g),
            "same": same,
            "related": int((g.label == "related").sum()),
            "share": share,
            "low": low,
            "high": high,
        }
    return out


def export(run: dict, labels: pd.DataFrame | None = None) -> dict:
    n, p, today = run["notices"], run["products"], run["today"]
    cases = predict.add_history(run["cases"], n)
    # The habit of following changed after 2021, so older products are left out of the live model.
    recent = cases[cases.day >= day(ALL_FOUR)]
    model = predict.FollowOn().fit(recent)
    open_now = cases[(cases.day >= today - OPEN_DAYS) & ~cases.event]
    chances = model.chance(open_now, age=(today - open_now.day).to_numpy())
    logged = log.append(open_now, chances, n.id, iso(today))
    report = predict.evaluate(recent, day(TEST_FROM), today)
    since = p[p.day >= day(ALL_FOUR)]
    weights = pd.Series(model.model[-1].coef_[0][: len(model.columns)], index=model.columns)
    summary = {
        "updated": iso(today), "start": n.date.min(), "all_four": ALL_FOUR, "test_from": TEST_FROM,
        "notices": {r: int((n.regulator == r).sum()) for r in REGULATORS}, "uk_repeats": run["uk_repeats"],
        "products": len(p), "linked": int((p.regulators > 1).sum()),
        "since": {"products": len(since), **{str(k): int((since.regulators == k).sum()) for k in (1, 2, 3, 4)}},
        "lags": lag_section(run), "follow": follow_section(run), "stated": stated_market(run),
        "matching": matching(run, labels), "group_accuracy": run["group_accuracy"],
        "model": report, "weights": weights.round(3).to_dict(), "log": log.score(log.read(), n, cases, today),
    }  # fmt: skip
    OUT.mkdir(parents=True, exist_ok=True)
    for name, value in (("summary", summary), ("products", linked_products(run)), ("open", open_cases(run, open_now, chances))):
        text = json.dumps(value, ensure_ascii=False, separators=(",", ":"), default=float)
        (OUT / f"{name}.json").write_text(text, encoding="utf8", newline="\n")
    print(f"{len(n)} notices, {summary['linked']} products in more than one market, {logged} predictions logged")
    return summary
