"""Build the public Kaggle dataset from the stored notices.

    pip install -e .[dataset]
    python -m dataset.build

Writes CSV files, a cover image and dataset-metadata.json to data/kaggle/, which git ignores. Nothing is
uploaded. Company names and contact details other than the brand are left out, and so is the text of Canadian
notice pages, which has stricter terms than Canada's open data feed.
"""

import html
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

from dataset import docs
from recalls import export, pipeline, store
from recalls.lags import REGULATORS

OUT = Path("data/kaggle")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}")
# Many model numbers look like phone numbers, so a bare one is only removed after a word such as "call".
PHONE = re.compile(
    r"(?i)(?<![\d-])1[-. ]8\d\d[-. ]\d{3}[-. ]\d{4}\b|\([2-9]\d{2}\) ?\d{3}[-. ]\d{4}\b"
    r"|(?<=toll-free at )\d{3}[-. ]\d{3}[-. ]\d{4}\b|(?<=call )\d{3}[-. ]\d{3}[-. ]\d{4}\b"
)
#: US and Canadian notices nearly always mention injuries, often to say that none were reported. For them this
#: hazard is kept only when the title names it.
FALLS = "Falls and injuries"
FALL_WORDS = re.compile(r"(?i)\bfall|lacerat|\bimpact|crush|amputat|\bcuts?\b|tip[- ]?over|collapse|trip hazard|entrap")

SPELLINGS = {
    "Hong Kong": r"hong kong.*",
    "Taiwan": r"taiwan.*",
    "China": r"(?:the )?(?:people.?s republic of china|china|p\.?r\.? ?china|prc)",
    "Turkey": r"t(?:u|ü)rkiye|turkey",
}


def clean(text: str | None) -> str | None:
    text = re.sub(r"</?(?:a|font|b|i|u|p|br|strong|em|span)\b[^>]*(?:>|$)", " ", html.unescape(text or ""))
    text = PHONE.sub("[phone removed]", EMAIL.sub("[email removed]", text))
    return " ".join(text.split()) or None


def hazards(notice) -> str | None:
    generic = notice.regulator in ("US", "CA") and not FALL_WORDS.search(notice.title or "")
    return joined(h for h in notice.hazards or [] if not (generic and h == FALLS))


def country(text: str | None) -> str | None:
    text = clean(text)
    if not text or re.search(r"(?i)unknown|not (?:known|specified|stated)", text):
        return None
    for name, pattern in SPELLINGS.items():
        if re.fullmatch(pattern, text, re.I):
            return name
    return text


def joined(values) -> str | None:
    return " | ".join(dict.fromkeys(str(v) for v in values or [])) or None


def product_ids(n: pd.DataFrame) -> pd.Series:
    """Name a product after its first notice, so the id does not depend on the order of one run."""
    first = n.sort_values(["day", "id"]).drop_duplicates("product_id").set_index("product_id").id
    return "P-" + n.product_id.map(first)


def notices_table(notices: pd.DataFrame, run: dict) -> pd.DataFrame:
    n = run["notices"]
    extra = pd.DataFrame({"id": n.id, "product_id": product_ids(n), "category": n.group})
    t = notices.merge(extra, on="id", how="left", validate="one_to_one")
    canada, us = t.regulator == "CA", t.regulator == "US"
    text = t.description.map(clean)
    return pd.DataFrame({
        "notice_id": t.id, "product_id": t.product_id, "regulator": t.regulator, "date": t.date,
        "title": t.title.map(clean), "product": t["product"].map(clean), "brand": t.brand.map(clean),
        "category": t.category, "category_predicted": us, "category_published": t.category_raw.map(clean),
        "hazards": [hazards(x) for x in t.itertuples()], "risk_level": t.risk.map(clean), "origin": t.origin.map(clean),
        "origin_country": t.origin.map(country),
        "notifying_country": t.notifier, "units_us": t.units.map(lambda u: (u or {}).get("US")).astype("Int64"),
        "units_canada": t.units.map(lambda u: (u or {}).get("CA")).astype("Int64"),
        "models": t.models.map(joined), "barcodes": t.gtins.map(joined), "amazon_asins": t.asins.map(joined),
        "description": text.where(~canada), "repeats_uk_notice": pipeline.filed_by_uk(t),
        "reference": t.ref, "url": t.url,
    }).sort_values(["date", "notice_id"])  # fmt: skip


def products_table(run: dict) -> pd.DataFrame:
    n, p = run["notices"], run["products"]
    names = dict(zip(n.product_id, product_ids(n), strict=True))
    out = pd.DataFrame({
        "product_id": p.product_id.map(names), "name": [clean(export.names(q, n)) for _, q in p.iterrows()],
        "category": p.group, "hazards": [hazards(n.loc[int(r)]) for r in p.row],
        "first_date": p.date, "first_regulator": p.leaders, "regulator_count": p.regulators,
    })  # fmt: skip
    for r in REGULATORS:
        rows = p[f"row_{r}"]
        out[f"date_{r.lower()}"] = [n.date[int(i)] if not np.isnan(i) else None for i in rows]
    for r in REGULATORS:
        out[f"days_to_{r.lower()}"] = (p[f"day_{r}"] - p.day).astype("Int64")
    for r in REGULATORS:
        out[f"notice_id_{r.lower()}"] = [n.id[int(i)] if not np.isnan(i) else None for i in p[f"row_{r}"]]
    return out.sort_values(["first_date", "product_id"])


def pairs_table(notices: pd.DataFrame, run: dict, labels: pd.DataFrame) -> pd.DataFrame:
    """Pairs with a known answer: linked by the regulators themselves, or read side by side."""
    n, pairs = run["notices"], run["pairs"]
    title = dict(zip(notices.id, notices.title.map(clean), strict=True))
    own = pairs[pairs.declared]
    a = pd.DataFrame({"notice_id_a": n.id[own.i].to_numpy(), "notice_id_b": n.id[own.j].to_numpy(), "regulators": own.pair.to_numpy(),
                      "label": "same", "label_source": "regulator_link", "matcher_score": own.score.round(3).to_numpy()})  # fmt: skip
    b = labels.rename(columns={"a": "notice_id_a", "b": "notice_id_b", "pair": "regulators", "score": "matcher_score"})
    b["label_source"] = b.kind.map({"linked": "read_matched", "near": "read_near_miss"})
    out = pd.concat([a, b[a.columns]], ignore_index=True)
    out = out[out.notice_id_a.isin(title) & out.notice_id_b.isin(title)]
    out.insert(2, "title_a", out.notice_id_a.map(title))
    out.insert(3, "title_b", out.notice_id_b.map(title))
    return out.sort_values(["label_source", "notice_id_a", "notice_id_b"])


def main() -> None:
    notices = store.read()
    labels = pd.read_csv("data/labels/pairs.csv")
    run = pipeline.run(notices, labels)
    tables = {
        "notices.csv": notices_table(notices, run),
        "products.csv": products_table(run),
        "matching_pairs.csv": pairs_table(notices, run, labels),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    for name, table in tables.items():
        table.to_csv(OUT / name, index=False, encoding="utf8", lineterminator="\n")
        print(name, table.shape)
    facts = {"group_accuracy": run["group_accuracy"], "today": notices.date.max()}
    (OUT / "dataset-metadata.json").write_text(
        json.dumps(docs.metadata(tables, facts), indent=1, ensure_ascii=False), encoding="utf8", newline="\n"
    )
    from dataset import cover  # needs matplotlib, which the tests do without

    cover.draw(tables["products.csv"], OUT / "dataset-cover-image.png")


if __name__ == "__main__":
    main()
