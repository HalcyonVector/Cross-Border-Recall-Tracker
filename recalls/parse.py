"""Turn raw notices from four regulators into one table with the same columns."""

import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

import pandas as pd
from selectolax.lexbor import LexborHTMLParser as HTMLParser

from recalls import fetch
from recalls.text import asins, gtins, hazards, models, stated_hazards, tidy, units

COLUMNS = [
    "id", "regulator", "date", "url", "title", "product", "brand", "firms", "category_raw", "hazards", "models",
    "gtins", "asins", "origin", "notifier", "units", "links", "ref", "risk", "description", "version",
    "stated",
]  # fmt: skip


def row(**values) -> dict:
    return {column: values.get(column) for column in COLUMNS}


def company(name: str) -> str:
    """'Fisher & Paykel Appliances (Thailand) Co., Ltd, of Thailand' becomes 'Fisher & Paykel Appliances'."""
    name = re.split(r",? of [A-Z]|\(|,? (?:based|located) in ", tidy(name))[0]
    return re.sub(r"[,.]? +(?:Inc|LLC|L\.L\.C|Ltd|Limited|Corp|Corporation|Co|Company|GmbH|S\.?A|LP|ULC|PLC|B\.?V)\b\.?,?", "",
                  name, flags=re.I).strip(" ,.")  # fmt: skip


def cpsc_brand(title: str) -> str:
    """CPSC titles start 'Brand Recalls Product ...' or name the firm at the end."""
    match = re.match(r"(.+?) (?:Re-?announces|Recalls?|Expands|Reannounces)\b", title)
    if match and " Recalled" not in match.group(0):
        return company(match.group(1))
    match = re.search(
        r"(?:Manufactured|Imported|Sold|Distributed|Made)(?: Exclusively)?(?: \w+)? (?:by|at) (.+?)(?:;|\(|$)", title
    )
    return company(match.group(1)) if match else ""


def parse_cpsc(paths: list[Path]) -> list[dict]:
    latest: dict[int, dict] = {}
    for path in paths:
        for record in json.loads(fetch.load(path)):
            held = latest.get(record["RecallID"])
            if not held or record["LastPublishDate"] >= held["LastPublishDate"]:
                latest[record["RecallID"]] = record
    rows = []
    for r in latest.values():

        def names(key: str, field: str = "Name", r=r) -> list[str]:
            return [tidy(x.get(field)) for x in r.get(key) or [] if tidy(x.get(field))]

        count = " ; ".join(names("Products", "NumberOfUnits"))
        sold = units(count)
        lead = re.match(r"\D{0,20}" + r"([\d,.]+)( million)?", count)
        if "US" not in sold and lead and re.search(r"\d", lead.group(1)):
            number = float(re.sub(r"[^\d.]", "", lead.group(1)).strip(".") or 0)
            sold["US"] = int(number * 1_000_000 if lead.group(2) else number)
        text = tidy(r["Description"])
        hazard = " ".join(names("Hazards")) or r["Title"]
        rows.append(row(
            id=f"US-{r['RecallID']}", regulator="US", date=r["RecallDate"][:10], url=r["URL"], title=tidy(r["Title"]),
            product="; ".join(names("Products")), brand=cpsc_brand(tidy(r["Title"])),
            firms=[company(n) for key in ("Manufacturers", "Importers", "Distributors") for n in names(key)],
            hazards=hazards(hazard), stated=stated_hazards(hazard), models=models(" ".join(names("Products", "Model")) + " " + text),
            gtins=gtins(" ; ".join(names("ProductUPCs", "UPC")) + " ; " + text), asins=asins(text + r["Title"]),
            origin=", ".join(names("ManufacturerCountries", "Country")), units=sold,
            links=names("Inconjunctions", "URL"), ref=r["RecallNumber"], description=text,
        ))  # fmt: skip
    return rows


def _after(text: str, label: str, stop: str) -> str:
    match = re.search(label + r":?\s*(.+?)\s*(?:" + stop + ")", text, re.S)
    return tidy(match.group(1)) if match else ""


def canada_date(text: str) -> str | None:
    match = re.search(r"Original published date:?\s*(\d{4}-\d{2}-\d{2})", text)
    if match:
        return match.group(1)
    for label in ("Posting date", "Starting date"):
        match = re.search(label + r":?\s*([A-Z][a-z]+ \d{1,2}, \d{4})", text)
        if match:
            return datetime.strptime(match.group(1), "%B %d, %Y").date().isoformat()
    return None


def parse_canada_page(record: dict, body: bytes) -> dict | None:
    tree = HTMLParser(body.decode("utf-8", "replace"))
    main = tree.css_first("main") or tree.body
    links = [a.attributes.get("href") or "" for a in main.css("a")]
    for node in main.css("script, style, nav, .gc-subscribe, .blazy__gcext-lightbox"):
        node.decompose()
    text = tidy(main.text(separator=" "))
    date = canada_date(text)
    if not date:
        return None
    reference = re.search(r"Identification number:?\s*(RA-\d+)", text)
    about = _after(
        text,
        r"(?:Product description|Affected products)(?! What you should do)",
        "Hazard identified|What you should do|Number [Ss]old",
    )
    danger = _after(text, "Hazard identified", "Number sold|What you should do") or _after(
        text, r"Issue (?=The|There|A |An |Health|These|This|When|If)", "What you should do|Additional information"
    )
    danger = " ".join([danger, tidy(record.get("Issue")), tidy(record["Title"])])
    sold = _after(text, "Number [Ss]old", "Time [Pp]eriod|Place of|Details|Companies")
    firms = _after(text, r"(?:Origin|origin|Details|Images)? ?Companies", "Images|Published by|What you should do|Date modified")
    title = tidy(record["Title"])
    category = tidy(record.get("Category")) or _after(text, "Subcategory", "Source of recall")
    return row(
        id=f"CA-{record['NID']}", regulator="CA", date=date, url=record["URL"], title=title,
        product=tidy(record.get("Product")) if tidy(record.get("Product")) not in ("", "--") else title,
        brand=_after(text, r"Brand\(s\)", "Last updated") or canada_brand(title),
        firms=canada_firms(firms), category_raw=category,
        hazards=hazards(danger), stated=stated_hazards(danger),
        models=models(about + " " + title), gtins=gtins(about), asins=asins(about),
        origin=canada_origin(_after(text, "Place of [Oo]rigin", "Details|Companies|Images")),
        units=canada_units(sold),
        links=[u for u in links if re.search(r"cpsc\.gov/\S*\d", u, re.I)],
        ref=reference.group(1) if reference else None, description=about, version=fetch.canada_page(record).name.split(".")[0],
    )  # fmt: skip


def canada_units(text: str) -> dict[str, int]:
    found = units(text)
    if "CA" not in found:
        first = re.search(r"\d{1,3}(?:,\d{3})+|\d{1,3}(?: \d{3})+|\d+", text)
        if first and not re.search(r"United States|U\.S\.", text[: first.end() + 60]):
            found["CA"] = int(re.sub(r"\D", "", first.group(0)))
    return found


def canada_brand(title: str) -> str:
    match = re.match(r"(.+?) (?:recalls?|expands|is recalling)\b", title, re.I)
    if match and not re.match(r".+? recalled", match.group(0) + title[match.end() : match.end() + 2]):
        return company(match.group(1))
    match = re.search(r"\bby (.+)$", title)
    return company(match.group(1)) if match else ""


def canada_origin(text: str) -> str:
    match = re.search(r"(?:in|from|:)\s+(?:the )?([A-Z][A-Za-z ,.]+)", text)
    return tidy(match.group(1)).strip(" .") if match else tidy(text)[:60]


def canada_firms(text: str) -> list[str]:
    """'Importer 3M Canada Company London Ontario CANADA Manufacturer ...': roles split the list."""
    parts = re.split(
        r"\b(?:Manufacturer|Importer|Distributor|Retailer|Recalling firm|Exporter|Seller|Producer|Packager)s?\b", text
    )
    return [company(" ".join(p.split()[:7])) for p in parts[1:] if p.strip()][:8]


def parse_canada() -> list[dict]:
    rows, undated, missing = [], 0, 0
    for record in fetch.canada_index():
        path = fetch.canada_page(record)
        body = fetch.load(path) if path.exists() else b""
        if not body:
            missing += 1
            continue
        parsed = parse_canada_page(record, body)
        undated += parsed is None
        if parsed:
            rows.append(parsed)
    print(f"Canada: {len(rows)} parsed, {undated} without a date, {missing} pages missing")
    return rows


def parse_eu(paths: list[Path]) -> list[dict]:
    latest: dict[str, dict] = {}
    for path in sorted(paths):
        report = ET.fromstring(fetch.load(path))
        for alert in report.iter("notifications"):
            r = {item.tag: tidy(item.text) for item in alert}
            # Two alerts from 2021 have no date of their own. The report they came in does.
            r["publicationDate"] = r.get("publicationDate") or report.findtext("report_date").replace("/", "-")
            # The same case can appear in two weekly reports. Keep the first date it was published.
            held = latest.get(r["caseNumber"])
            if held and _eu_date(held) <= _eu_date(r):
                r["publicationDate"] = held["publicationDate"]
            latest[r["caseNumber"]] = r
    rows = []
    for case, r in latest.items():
        about, product = r.get("description", ""), r.get("product", "")
        name = tidy(f"{r.get('brand', '')} {r.get('name', '')}")
        rows.append(row(
            id=f"EU-{case}", regulator="EU", date=_eu_date(r), url=r.get("reference"), title=": ".join(filter(None, [product, name])),
            product=product, brand=blank(r.get("brand")), firms=[r["onlineTrader"]] if r.get("onlineTrader") else [],
            category_raw=r.get("category"), hazards=hazards(f"{r.get('riskType', '')} {r.get('danger', '')}"),
            models=models(f"{r.get('type_numberOfModel', '')} {r.get('name', '')}") + digits_only(r.get("type_numberOfModel", "")),
            gtins=gtins(r.get("barcode", "").replace(",", " ; ")), asins=asins(f"{about} {r.get('type_numberOfModel', '')} {r.get('name', '')}"),
            origin=r.get("countryOfOrigin"), notifier=r.get("notifyingCountry"), units={}, links=[], ref=case,
            risk=r.get("level"), description=tidy(f"{r.get('name', '')}. {about}"),
        ))  # fmt: skip
    return rows


def _eu_date(record: dict) -> str:
    return datetime.strptime(record["publicationDate"], "%d-%m-%Y").date().isoformat()


def blank(value: str | None) -> str:
    value = tidy(value)
    return "" if re.fullmatch(r"(?i)(unknown|n/?a|none|no brand|not known|-+|unbranded|no name|generic)?\.?", value) else value


def digits_only(text: str) -> list[str]:
    """All-digit model numbers, trusted only where the publisher has a model field."""
    return [t for t in re.findall(r"\b\d{4,11}\b", text or "")][:10]


def parse_uk(paths: list[Path]) -> list[dict]:
    latest: dict[str, dict] = {}
    for path in paths:
        body = fetch.load(path)
        if not body:
            continue
        doc = json.loads(body)
        held = latest.get(doc["base_path"])
        if not held or doc["public_updated_at"] >= held["public_updated_at"]:
            latest[doc["base_path"]] = doc | {"version": path.name.split(".")[0]}
    rows = []
    for base, doc in latest.items():
        details, version = doc["details"], doc["version"]
        meta, html = details.get("metadata", {}), HTMLParser(details["body"])
        cells = {}
        for tr in html.css("tr"):
            pair = [tidy(c.text(separator=" ")) for c in tr.css("th, td")]
            if len(pair) >= 2:
                cells[pair[0]] = pair[1]
        text = tidy(html.text(separator=" "))
        title = re.sub(r"^Product (?:Recall|Safety Report|Safety Alert):\s*|\s*\(\d{4}-\d+\)\s*$", "", tidy(doc["title"]))
        named = " ".join(v for k, v in cells.items() if re.search(r"model|sku|listing name|item number|part number", k, re.I))
        codes = " ; ".join(v for k, v in cells.items() if re.search(r"barcode|ean|upc|gtin|identif", k, re.I))
        # Alerts from 2021 were loaded in bulk in March 2022, so the page's own publication date can be
        # a year late. The stated alert date is the one that says when the regulator acted.
        date = meta.get("product_recall_alert_date") or doc["first_published_at"][:10]
        rows.append(row(
            id="UK-" + base.rsplit("/", 1)[1], regulator="UK", date=date, url="https://www.gov.uk" + base,
            title=title, product=title, brand=blank(cells.get("Brand", "")),
            firms=[company(cells[k]) for k in ("Manufacturer", "Importer") if blank(cells.get(k, ""))],
            category_raw=meta.get("product_category"), hazards=hazards(_after(text, "Hazard:", "Corrective action") or text),
            models=models(f"{named} {title}") + digits_only(named), gtins=gtins(codes), asins=asins(text),
            origin=cells.get("Country of Origin"), units={}, links=[],
            ref=(re.search(r"\d{4}-\d{4}", doc["title"]) or [None])[0], risk=meta.get("product_risk_level"),
            description=tidy(f"{cells.get('Amazon listing name', '')} {cells.get('Product Description', '')}"), version=version,
        ))  # fmt: skip
    return rows


def vehicle(r: dict) -> bool:
    """Cars and trucks are left out: the US and Canada handle them at other agencies (NHTSA, Transport Canada)."""
    return bool(re.match(r"(?i)motor[ -]vehicles", r["category_raw"] or ""))


def build() -> pd.DataFrame:
    """Parse everything in data/raw."""
    raw = fetch.RAW
    rows = parse_cpsc(sorted((raw / "cpsc").glob("*.json.gz")))
    if (raw / "canada" / "feed.json.gz").exists():
        rows += parse_canada()
    rows += parse_eu(list((raw / "eu").glob("*.xml.gz")))
    rows += parse_uk(sorted((raw / "uk").glob("*.json.gz")))
    for r in rows:
        r["description"] = (r["description"] or "")[:900]
        r["models"] = list(dict.fromkeys(r["models"]))[:40]
    table = pd.DataFrame([r for r in rows if not vehicle(r)], columns=COLUMNS).drop_duplicates("id")
    return table[table.date >= fetch.START]
