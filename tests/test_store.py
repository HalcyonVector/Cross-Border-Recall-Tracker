import json

from recalls import categories, link, store


def test_missing_text_reads_back_as_none(tmp_path, monkeypatch):
    # US notices have no category, and pandas 3 used to hand it over as NaN and stop the update.
    row = {
        "regulator": "US",
        "date": "2026-12-17",
        "title": "Bamboo Blinds",
        "firms": [],
        "models": [],
        "gtins": [],
        "hazards": [],
    }
    rows = [
        {**row, "id": "US-1", "category_raw": None},
        {**row, "id": "CA-1", "regulator": "CA", "category_raw": "Toys", "brand": "Acme"},
    ]
    (tmp_path / "US").mkdir()
    (tmp_path / "US" / "2026-12.jsonl").write_text("\n".join(map(json.dumps, rows)), encoding="utf8")
    monkeypatch.setattr(store, "FOLDER", tmp_path)

    notices = store.read()

    assert notices.category_raw.tolist() == [None, "Toys"]
    assert notices.brand.tolist() == [None, "Acme"]
    assert [categories.mapped(raw) for raw in notices.category_raw] == [None, "Toys"]
    assert "nan" not in " ".join(link.prepare(notices).name_text)
