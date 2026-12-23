"""A record of every prediction, written before the outcome is known.

Each line holds the SHA-256 of the line before it, so a past prediction cannot be changed without
breaking every later hash. Outcomes are never written back: scoring compares the log with today's data.
"""

import hashlib
import json
from pathlib import Path

import pandas as pd

FOLDER = Path("data/predictions")
START = "0" * 64


def read(folder: Path = FOLDER) -> list[dict]:
    return [json.loads(line) for path in sorted(folder.glob("*.jsonl")) for line in path.open(encoding="utf8")]


def digest(entry: dict) -> str:
    body = {k: v for k, v in entry.items() if k != "hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def verify(entries: list[dict]) -> None:
    previous = START
    for number, entry in enumerate(entries, 1):
        if entry["previous"] != previous or digest(entry) != entry["hash"]:
            raise ValueError(f"prediction {number} does not match its hash")
        previous = entry["hash"]


def append(cases: pd.DataFrame, chances: pd.DataFrame, ids: pd.Series, made_on: str, folder: Path = FOLDER) -> int:
    """Log each new (notice, target) once. `ids` maps a notice row to its id.

    A horizon that had already passed on the day is left out, so nothing is scored that was known when logged.
    """
    entries = read(folder)
    verify(entries)
    done = {(e["notice"], e["target"]) for e in entries}
    previous, lines = entries[-1]["hash"] if entries else START, []
    for case, chance in zip(cases.itertuples(), chances.to_dict("records"), strict=True):
        key = (ids[case.row], case.target)
        if key in done:
            continue
        entry = {"made_on": made_on, "notice": key[0], "target": key[1], "first_day": pd.Timestamp.fromordinal(case.day).date().isoformat(),
                 "chance": {str(h): round(p, 4) for h, p in chance.items() if p == p}, "previous": previous}  # fmt: skip
        entry["hash"] = previous = digest(entry)
        lines.append(json.dumps(entry, sort_keys=True, separators=(",", ":")) + "\n")
    if lines:
        folder.mkdir(parents=True, exist_ok=True)
        with (folder / f"{made_on[:7]}.jsonl").open("a", encoding="utf8", newline="\n") as file:
            file.writelines(lines)
    return len(lines)


def score(entries: list[dict], notices: pd.DataFrame, cases: pd.DataFrame, today: int) -> dict:
    """Compare logged chances with what happened, for horizons that have fully passed."""
    product = dict(zip(notices.id, notices.product_id, strict=True))
    outcome = {(c.product_id, c.target): (c.day, c.time, c.event) for c in cases.itertuples()}
    result = {}
    for horizon in ("30", "90", "365"):
        pairs = []
        for e in entries:
            start = pd.Timestamp(e["first_day"]).toordinal()
            known = outcome.get((product.get(e["notice"]), e["target"]))
            if known and horizon in e["chance"] and start + int(horizon) <= today:
                day, time, event = known
                acted = day + time if event else None
                if acted and acted <= pd.Timestamp(e["made_on"]).toordinal():
                    continue  # A notice that was already out, but reached the data after the prediction.
                pairs.append((e["chance"][horizon], bool(acted and acted <= start + int(horizon))))
        if pairs:
            result[horizon] = {
                "n": len(pairs), "followed": sum(y for _, y in pairs), "expected": sum(p for p, _ in pairs),
                "brier": sum((p - y) ** 2 for p, y in pairs) / len(pairs),
            }  # fmt: skip
    return {"logged": len(entries), "scored": result}
