"""Download raw notices from the four regulators into data/raw.

Nothing is parsed here beyond what is needed to know which files to ask for, so the raw copy can be
re-read after a parsing change without asking the publishers again. Files already on disk are skipped,
which makes an interrupted run safe to repeat.
"""

import argparse
import gzip
import hashlib
import json
import re
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta
from pathlib import Path

import httpx

RAW = Path("data/raw")
AGENT = "cross-border-recall-tracker/1.0 (student research project)"

CPSC = "https://www.saferproducts.gov/RestWebServices/Recall?format=json"
CANADA = "https://recalls-rappels.canada.ca/sites/default/files/opendata-donneesouvertes/HCRSAMOpenData.json"
EU_INDEX = "https://ec.europa.eu/safety-gate-alerts/api/download/weeklyReport/list/xml/en"
UK_SEARCH = "https://www.gov.uk/api/search.json"
UK_CONTENT = "https://www.gov.uk/api/content"

#: Health Canada's consumer product notices. Food, drugs, medical devices and vehicles are out of scope.
CANADA_DEPARTMENTS = {"Consumer product safety"}
#: The study starts in 2011, when the Canada Consumer Product Safety Act came into force.
START = "2011-01-01"


def client() -> httpx.Client:
    return httpx.Client(headers={"User-Agent": AGENT}, timeout=httpx.Timeout(120, connect=20), follow_redirects=True)


def get(http: httpx.Client, url: str, check=lambda body: None) -> bytes | None:
    """Fetch with retries. Returns None for a page that is gone (404 or 410)."""
    error: Exception | None = None
    for attempt in range(5):
        if attempt:
            time.sleep(2**attempt)
        try:
            response = http.get(url)
            if response.status_code in (404, 410):
                return None
            response.raise_for_status()
            check(response.content)
            return response.content
        except (httpx.HTTPError, ValueError) as caught:
            error = caught
    raise RuntimeError(f"gave up on {url}: {error}")


def save(path: Path, body: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(path.suffix + ".part")
    part.write_bytes(gzip.compress(body, mtime=0))
    part.replace(path)


def load(path: Path) -> bytes:
    return gzip.decompress(path.read_bytes())


def fetch_all(jobs: list[tuple[str, Path]], workers: int, pause: float, check=lambda body: None) -> None:
    """Fetch many URLs with a small, fixed number of connections."""
    print(f"{len(jobs)} to download", flush=True)
    with client() as http, ThreadPoolExecutor(workers) as pool:

        def one(job: tuple[str, Path]) -> None:
            url, path = job
            body = get(http, url, check)
            save(path, body if body is not None else b"")
            time.sleep(pause)

        for done, future in enumerate(as_completed([pool.submit(one, job) for job in jobs]), 1):
            future.result()
            if done % 250 == 0:
                print(f"  {done}/{len(jobs)}", flush=True)


def cpsc(since: date) -> None:
    def check(body: bytes) -> None:
        # When its database is down the API answers 200 with one fake recall whose title is the error.
        if any(not record.get("RecallID") for record in json.loads(body)):
            raise ValueError("CPSC returned an error record")

    with client() as http:
        full = RAW / "cpsc" / "all.json.gz"
        if full.exists():
            url, path = f"{CPSC}&LastPublishDateStart={since}", RAW / "cpsc" / f"since-{since}.json.gz"
        else:
            url, path = f"{CPSC}&RecallDateStart=2005-01-01", full
        save(path, get(http, url, check))


def canada_page(record: dict) -> Path:
    # An edited notice gets a new "Last updated", and so a new file.
    stamp = re.sub(r"\D", "", record.get("Last updated") or "") or "undated"
    return RAW / "canada" / "pages" / f"{record['NID']}-{stamp}.html.gz"


def canada_index() -> list[dict]:
    records = json.loads(load(RAW / "canada" / "feed.json.gz"))
    # A notice last updated before the start was also published before it.
    return [
        r
        for r in records
        if (r.get("Organization") or "").strip() in CANADA_DEPARTMENTS and (r.get("Last updated") or "9") >= START
    ]


def canada(known: set[str] = frozenset()) -> None:
    with client() as http:
        save(RAW / "canada" / "feed.json.gz", get(http, CANADA, json.loads))
    jobs = [(r["URL"], canada_page(r)) for r in canada_index()]
    fetch_all([j for j in jobs if not j[1].exists() and j[1].name.split(".")[0] not in known], workers=8, pause=0.1)


def eu(since: date) -> None:
    with client() as http:
        root = ET.fromstring(get(http, EU_INDEX, ET.fromstring))
    recent = date.today() - timedelta(weeks=5)
    jobs = []
    for report in root.iter("weeklyReport"):
        day = datetime.strptime(report.findtext("publicationDate"), "%d/%m/%Y").date()
        path = RAW / "eu" / f"{report.findtext('reference')}.xml.gz"
        # Recent reports are read again because alerts in them are sometimes corrected.
        if day >= since and (not path.exists() or day >= recent):
            jobs.append((report.findtext("URL").strip(), path))
    fetch_all(jobs, workers=4, pause=0.5, check=ET.fromstring)


def uk(since: date) -> None:
    jobs, start = [], 0
    with client() as http:
        while True:
            query = (
                f"{UK_SEARCH}?filter_format=product_safety_alert_report_recall&count=500&start={start}"
                "&order=-public_timestamp&fields=link,public_timestamp"
            )
            results = json.loads(get(http, query, json.loads))["results"]
            for r in results:
                if r["public_timestamp"][:10] >= str(since):
                    key = hashlib.sha1((r["link"] + r["public_timestamp"]).encode()).hexdigest()[:16]
                    jobs.append((UK_CONTENT + r["link"], RAW / "uk" / f"{key}.json.gz"))
            if len(results) < 500 or results[-1]["public_timestamp"][:10] < str(since):
                break
            start += 500
    fetch_all([j for j in jobs if not j[1].exists()], workers=4, pause=0.2, check=json.loads)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", choices=["cpsc", "canada", "eu", "uk"])
    parser.add_argument("--since", type=date.fromisoformat, default=date.fromisoformat(START))
    args = parser.parse_args()
    canada() if args.source == "canada" else globals()[args.source](args.since)
    print(args.source, "done", flush=True)


if __name__ == "__main__":
    main()
