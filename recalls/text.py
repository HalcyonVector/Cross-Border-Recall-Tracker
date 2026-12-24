"""Extraction of product identifiers, hazards and unit counts from notice text."""

import re
import unicodedata

HAZARDS = {
    # Order matters only for display. A notice can carry several.
    "Fire and burns": r"\bfire|burn|flammab|overheat|ignit|explo|scald|therm(al|ic) ",
    "Electric shock": r"electr(ic|ical)? ?(shock|ocution)|electrocut|\bshock hazard|live parts",
    "Choking and swallowing": r"chok|swallow|ingest|small parts|magnet|button (cell|batter)|aspirat",
    "Suffocation and strangling": r"suffocat|strang|entrap|asphyxia|airway|drawstring",
    "Falls and injuries": r"\bfall|lacerat|\binjur|impact|crush|amputat|\bcuts?\b|tip[- ]?over|collapse|trip hazard",
    "Drowning": r"drown|buoyan|life ?jacket",
    "Chemical": r"chemical|phthalat|\blead\b|cadmium|toxic|poison|carbon monoxide|allerg|nickel|bisphenol|boron",
    "Hearing and sight": r"hearing|damage to (sight|eyes?)|eye injur|vision|blind",
}
_HAZARDS = {name: re.compile(pattern, re.I) for name, pattern in HAZARDS.items()}
FALLS = "Falls and injuries"
_FALLS = re.compile(
    r"\bfall|lacerat|impact|crush|amputat|\bcuts?\b|tip[- ]?over|collapse|trip hazard|\bcrash|los\w+ (?:of )?control|punctur|sharp",
    re.I,
)
#: Sentences that count incidents, such as "the company has received no reports of injuries in Canada".
_INCIDENTS = re.compile(
    r"\breports?\b[^.]*\b(?:incident|injur|accident|complaint|adverse|death|illness)|\b(?:incident|injur|complaint|accident)[^.]*\breport"
    r"|\b(?:received|aware of)\b[^.]*\b(?:reports?|incidents?|injur|complaints?)|\bno (?:known )?(?:incidents?|injur)",
    re.I,
)


def plain(text: str | None) -> str:
    """Lower-case ASCII words with single spaces, for comparing names."""
    text = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode().lower()
    text = re.sub(r"['’`]s\b", "s", text)
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def tidy(text: str | None) -> str:
    return re.sub(r"\s+", " ", (text or "").replace("\u200b", "").replace("\xa0", " ")).strip()


def hazards(text: str) -> list[str]:
    return [name for name, pattern in _HAZARDS.items() if pattern.search(text)]


def stated_hazards(text: str) -> list[str]:
    """Hazards in US and Canadian notices, which mention injuries even when the danger is another one.

    "Falls and injuries" needs a danger such as a fall, a cut or a crash, outside the sentences that only count
    incidents. A bare "injury" says how bad it could be rather than what could happen, so it counts only when no
    other hazard is named. The other hazards are found as usual.
    """
    others = [h for h in hazards(text) if h != FALLS]
    sentences = re.split(r"(?<=[a-z0-9)][.!?])\s+(?=[A-Z])", text)
    danger = " ".join(s for s in sentences if not _INCIDENTS.search(s))
    if _FALLS.search(danger) or (not others and re.search(r"(?i)\binjur", danger)):
        return [h for h in HAZARDS if h in others or h == FALLS]
    return others


def valid_gtin(code: str) -> bool:
    digits = [int(c) for c in code]
    total = sum(d * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(digits[:-1])))
    return (10 - total % 10) % 10 == digits[-1]


def gtins(text: str) -> list[str]:
    """Barcodes with a correct check digit, padded to 14 digits so UPC and EAN forms compare equal."""
    found = {}
    for run in re.findall(r"(?<![\d-])\d(?:[ -]?\d){11,13}(?![\d-])", text or ""):
        code = re.sub(r"\D", "", run)
        if len(code) in (12, 13, 14) and valid_gtin(code) and len(set(code)) > 3:
            found[code.zfill(14)] = None
    return list(found)


def asins(text: str) -> list[str]:
    return list(dict.fromkeys(re.findall(r"\bB0[0-9A-Z]{8}\b", text or "")))


def models(text: str) -> list[str]:
    """Tokens that look like model numbers: letters and digits mixed, or stated after the word model."""
    found = {}
    for token in re.findall(r"[A-Za-z0-9][A-Za-z0-9./_-]{2,24}", text or ""):
        key = re.sub(r"[^A-Z0-9]", "", token.upper())
        if len(key) < 4 or not re.search(r"\d", key) or not re.search(r"[A-Z]", key):
            continue
        if re.fullmatch(
            r"\d+(?:ST|ND|RD|TH|V|W|KG|G|ML|L|CM|MM|M|IN|INCH|LB|LBS|OZ|MAH|HZ|AH|PCS|PACK|YEARS?|MONTHS?"
            r"|PIECE|FT|FOOT|WATTS?|VOLTS?|AM|PM|D|T|X\d+\w*|K|COUNT|CT|GAL|QT|WAY|IN1|DAY|SPEED)",
            key,
        ):
            continue
        if re.fullmatch(r"(RN|CA|EN|ISO|IEC|ASTM\w?|UL|CFR|RA|LR|AG|CR|SR)\d+", key) or re.fullmatch(r"B0[0-9A-Z]{8}", key):
            continue
        found[key] = None
    return list(found)[:40]


# '300 mL' or '12 inch' is a size, not a count.
_NUMBER = (
    r"(\d{1,3}(?:,\d{3})+|\d{1,3}(?: \d{3})+|\d+(?:\.\d+)?)(?! ?-?(?:m?l|k?g|oz|lbs?|[cm]?m|inch|volts?|watts?)\b)( million)?"
)


def _count(match: re.Match) -> int:
    value = float(re.sub(r"[,\s]", "", match.group(1)))
    # One notice says '2,103,028 million units', so 'million' only counts after a small number.
    return int(value * 1_000_000 if match.group(2) and value < 1000 else value)


def units(text: str) -> dict[str, int]:
    """Units sold per country, read from phrases such as '433 (In addition, about 70 were sold in Canada)'.

    Only numbers directly tied to a country are returned.
    """
    text = tidy(text)
    found: dict[str, int] = {}
    places = {"CA": r"Canad(?:a|ian)", "US": r"(?:the )?(?:United States|U\.?S\.?A?\b)", "MX": r"Mexico"}
    for code, place in places.items():
        # Number, then at most a few words without another number, then the country.
        for match in re.finditer(_NUMBER + r"(?![\d%])[^\d;]{0,90}?\b(?:in|to|throughout|across|within) " + place, text, re.I):
            between = match.group(0)
            others = [p for c, p in places.items() if c != code]
            if not any(re.search(p, between, re.I) for p in others):
                found[code] = max(found.get(code, 0), _count(match))
    return found
