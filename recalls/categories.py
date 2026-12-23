"""One set of product groups for four regulators.

The EU, the UK and Canada publish a category, each with its own list, which maps directly. CPSC
publishes none, so its notices get the group a classifier learned from the other three.
"""

import re

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_predict
from sklearn.pipeline import make_pipeline

RULES = [
    ("Children's products", r"child|baby|infant|nursery"),
    ("Toys", r"^toy"),
    ("Cosmetics", r"cosmetic|beauty|personal care"),
    ("Clothing and jewellery", r"cloth|jewel|footwear|textile"),
    ("Protective gear", r"protective"),
    ("Sports and outdoors", r"sport|hobby|outdoor|recreation|leisure"),
    ("Electrical and electronics", r"electr|light|adaptor|laser|communication|appliance|audio|gadget|measuring"),
    ("Chemicals", r"chemical"),
    ("Tools and machinery", r"machin|tool|gas app|pressure|construction|building|lift|explosive atm"),
    ("Home and furniture", r"furnit|household|decorat|kitchen|home|stationery|pet"),
]
GROUPS = [name for name, _ in RULES] + ["Other"]


def mapped(raw: str | None) -> str | None:
    for name, pattern in RULES:
        if raw and re.search(pattern, raw, re.I):
            return name
    return "Other" if raw else None


def classifier():
    return make_pipeline(TfidfVectorizer(sublinear_tf=True, min_df=2, ngram_range=(1, 2)), LogisticRegression(max_iter=300))


def assign(notices: pd.DataFrame) -> tuple[pd.Series, float]:
    """Return a group for every notice, and the classifier's accuracy on Canadian notices it had not seen."""
    group = notices.category_raw.map(mapped)
    text = notices.name_text + " " + notices.body_text.str[:300]
    # Canadian and UK notices read most like CPSC's. EU alerts are sampled so they do not drown them out.
    known = group.notna() & (group != "Other")
    eu = known & (notices.regulator == "EU")
    train = known & (~eu | (np.random.default_rng(0).random(len(notices)) < 0.25))
    model = classifier()
    guesses = cross_val_predict(model, text[train], group[train], cv=3)
    canada = (notices.regulator[train] == "CA").to_numpy()
    accuracy = float((guesses[canada] == group[train].to_numpy()[canada]).mean()) if canada.any() else float("nan")
    blank = group.isna()
    if blank.any():
        group[blank] = model.fit(text[train], group[train]).predict(text[blank])
    return group, accuracy
