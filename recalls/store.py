"""The cleaned notices, kept in git as one JSON-lines file per regulator and month.

Monthly files keep daily commits small: a normal day only touches the current month.
"""

import json
from pathlib import Path

import pandas as pd

from recalls.parse import COLUMNS

FOLDER = Path("data/notices")


def read() -> pd.DataFrame:
    rows = [json.loads(line) for path in sorted(FOLDER.glob("*/*.jsonl")) for line in path.open(encoding="utf8")]
    notices = pd.DataFrame(rows, columns=COLUMNS).astype(object)
    # pandas 3 turns a missing text into NaN, which counts as true, so `x or ""` would let it through.
    return notices.where(notices.notna(), None)


def shown_hazards(notices: pd.DataFrame) -> pd.Series:
    """Hazards to show. The matcher keeps using the plain `hazards`, which its accuracy was checked with."""
    pairs = zip(notices.stated, notices.hazards, strict=True)
    return pd.Series([s if isinstance(s, list) else h for s, h in pairs], index=notices.index)


def merge(old: pd.DataFrame, new: pd.DataFrame) -> pd.DataFrame:
    """New rows replace old ones, but a notice keeps the earliest date it was seen with."""
    if old.empty:
        return new
    first = dict(zip(old.id, old.date, strict=True))
    new = new.assign(date=[min(d, first.get(i, d)) for i, d in zip(new.id, new.date, strict=True)])
    return pd.concat([old[~old.id.isin(set(new.id))], new], ignore_index=True)


def write(notices: pd.DataFrame) -> int:
    """Write the monthly files that changed and return how many did."""
    changed = 0
    months = notices.assign(month=notices.date.str[:7]).sort_values(["date", "id"])
    wanted = set()
    for (regulator, month), rows in months.groupby(["regulator", "month"]):
        path = FOLDER / regulator / f"{month}.jsonl"
        wanted.add(path)
        # Only US and Canadian notices have a "stated" list, so the others are written without it.
        records = rows[COLUMNS].astype(object).where(rows[COLUMNS].notna(), None).to_dict("records")
        text = "".join(
            json.dumps({k: v for k, v in r.items() if k != "stated" or v is not None}, ensure_ascii=False, separators=(",", ":"))
            + "\n"
            for r in records
        )
        if not path.exists() or path.read_text(encoding="utf8") != text:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf8", newline="\n")
            changed += 1
    for path in set(FOLDER.glob("*/*.jsonl")) - wanted:
        path.unlink()
    return changed
