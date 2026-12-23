"""Clean, link and group the notices. The result feeds the analysis and the site."""

import numpy as np
import pandas as pd

from recalls import categories, lags, link

#: Pairs scoring at least this are linked. See data/labels for how it was checked.
THRESHOLD = 0.6


def filed_by_uk(notices: pd.DataFrame) -> pd.Series:
    """EU alerts the UK itself filed for Northern Ireland after leaving the EU.

    They repeat the UK's own notices, so counting them as the EU acting would make the EU look as if it
    follows the UK within weeks.
    """
    return (notices.regulator == "EU") & (notices.date >= "2021") & notices.notifier.fillna("").str.contains("United Kingdom")


def read_by_hand(notices: pd.DataFrame, labels: pd.DataFrame | None) -> tuple[set, set]:
    """Pairs that were read side by side: which are the same product, and which are not."""
    if labels is None:
        return set(), set()
    row = {name: i for i, name in enumerate(notices.id)}
    pairs = [(row.get(a), row.get(b), label) for a, b, label in zip(labels.a, labels.b, labels.label, strict=True)]
    found = {(min(a, b), max(a, b), label == "same") for a, b, label in pairs if a is not None and b is not None}
    return {(a, b) for a, b, same in found if same}, {(a, b) for a, b, same in found if not same}


def run(notices: pd.DataFrame, labels: pd.DataFrame | None = None, threshold: float = THRESHOLD) -> dict:
    repeats = filed_by_uk(notices)
    n = link.prepare(notices[~repeats])
    n["group"], group_accuracy = categories.assign(n)
    matcher = link.Matcher(n)
    pairs = matcher.candidates()
    X = matcher.features(pairs)
    known = link.declared(n)
    rows, y = link.training_pairs(n, pairs, known)
    regulator = n.regulator.to_numpy()
    pairs["pair"] = [
        "-".join(sorted((regulator[i], regulator[j]), key=link.REGULATORS.index)) for i, j in zip(pairs.i, pairs.j, strict=True)
    ]
    model = link.Scorer(X[rows], y)
    pairs["score"] = model.score(X, (pairs.pair == "US-CA").to_numpy())
    pairs["anchored"] = link.anchored(X)
    pairs["declared"] = [p in known for p in zip(pairs.i, pairs.j, strict=True)]
    same, different = read_by_hand(n, labels)
    ruled_out = np.array([p in different for p in zip(pairs.i, pairs.j, strict=True)])
    usable = pairs[(pairs.anchored | pairs.declared) & ~ruled_out]
    group = link.cluster(regulator, usable, threshold, known | same)
    n["product_id"] = link.split_rounds(group, regulator, n.day.to_numpy())
    n["row"] = n.index
    today = int(n.day.max())
    products = lags.products(n)
    cases = lags.follow_table(products, n, today)
    return {
        "notices": n, "pairs": pairs, "X": X, "known": known, "train_rows": rows, "train_y": np.asarray(y), "model": model,
        "products": products, "cases": cases, "today": today, "group_accuracy": group_accuracy,
        "uk_repeats": int(repeats.sum()),
    }  # fmt: skip
