import pandas as pd

from recalls import store
from recalls.parse import COLUMNS


def test_corrected_labels_are_shown_and_survive_storage(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "FOLDER", tmp_path)
    base = dict.fromkeys(COLUMNS) | {"date": "2026-01-02", "hazards": ["Fire and burns", "Falls and injuries"]}
    rows = [
        base | {"id": "CA-1", "regulator": "CA", "stated": ["Fire and burns"]},
        base | {"id": "CA-2", "regulator": "CA", "stated": []},
        base | {"id": "EU-1", "regulator": "EU"},
    ]
    store.write(pd.DataFrame(rows, columns=COLUMNS))
    held = store.read().set_index("id")
    assert store.shown_hazards(held).to_dict() == {
        "CA-1": ["Fire and burns"],
        "CA-2": [],
        "EU-1": ["Fire and burns", "Falls and injuries"],
    }
    assert held.hazards["CA-1"] == ["Fire and burns", "Falls and injuries"]
    assert "stated" not in (tmp_path / "EU" / "2026-01.jsonl").read_text(encoding="utf8")
