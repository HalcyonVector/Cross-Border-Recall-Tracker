"""python -m recalls: refresh the data and everything built from it."""

import argparse
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

from recalls import export, fetch, parse, pipeline, store

LABELS = Path("data/labels/pairs.csv")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-fetch", action="store_true", help="use what is already downloaded and stored")
    args = parser.parse_args()
    held = store.read()
    if not args.no_fetch:
        # With a stored history, only recent changes are needed. Without one, everything since 2011 is.
        since = date.fromisoformat(fetch.START) if held.empty else date.today() - timedelta(days=35)
        fetch.cpsc(since)
        fetch.canada(set(held.version.dropna()))
        fetch.eu(since)
        fetch.uk(since)
    if fetch.RAW.exists():
        held = store.merge(held, parse.build())
        print(f"{store.write(held)} data files changed")
    labels = pd.read_csv(LABELS) if LABELS.exists() else None
    export.export(pipeline.run(store.read(), labels), labels)


if __name__ == "__main__":
    main()
