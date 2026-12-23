import gzip
import json

import pandas as pd

from recalls import parse
from recalls.pipeline import filed_by_uk
from recalls.store import merge


def test_canadian_dates_come_from_the_original_publication_not_the_last_update():
    assert parse.canada_date("Last updated 2026-01-08 Details Original published date: 2023-03-21 Alert") == "2023-03-21"
    assert parse.canada_date("Starting date: July 5, 2012 Posting date: July 6, 2012 Type") == "2012-07-06"
    assert parse.canada_date("Last updated 2026-01-08") is None


def test_uk_alert_date_beats_the_bulk_upload_date(tmp_path):
    doc = {
        "base_path": "/product-safety-alerts-reports-recalls/x", "title": "Product Recall: Kettle K100 (2101-0001)",
        "first_published_at": "2022-03-27T14:21:30Z", "public_updated_at": "2022-03-27T14:21:30Z",
        "details": {"body": "<p>Hazard: fire</p>", "metadata": {"product_recall_alert_date": "2021-02-01", "product_category": "toys"}},
    }  # fmt: skip
    path = tmp_path / "a.json.gz"
    path.write_bytes(gzip.compress(json.dumps(doc).encode()))
    row = parse.parse_uk([path])[0]
    assert (row["date"], row["title"], row["ref"]) == ("2021-02-01", "Kettle K100", "2101-0001")


def test_company_names_lose_their_legal_form():
    assert parse.company("Fisher & Paykel Appliances (Thailand) Co., Ltd, of Thailand") == "Fisher & Paykel Appliances"


def test_brand_from_both_cpsc_title_styles():
    assert parse.cpsc_brand("NZXT Recalls H1 Computer Cases Due to Fire Hazard") == "NZXT"
    assert (
        parse.cpsc_brand("Gas Ranges Recalled Due to Risk of Burn Hazard; Manufactured by Fisher & Paykel") == "Fisher & Paykel"
    )


def test_alerts_the_uk_filed_with_the_eu_are_recognised_only_after_it_left():
    rows = pd.DataFrame({
        "regulator": ["EU", "EU", "EU", "UK"], "date": ["2025-02-01", "2019-02-01", "2025-02-01", "2025-02-01"],
        "notifier": ["United Kingdom in respect of Northern Ireland", "United Kingdom", "Ireland", None],
    })  # fmt: skip
    assert filed_by_uk(rows).tolist() == [True, False, False, False]


def test_an_edited_notice_keeps_its_first_date():
    old = pd.DataFrame({"id": ["a", "b"], "date": ["2026-01-01", "2026-01-02"], "title": ["old", "b"]})
    new = pd.DataFrame({"id": ["a"], "date": ["2026-03-01"], "title": ["new"]})
    merged = merge(old, new).set_index("id")
    assert merged.loc["a"].tolist() == ["2026-01-01", "new"] and len(merged) == 2
