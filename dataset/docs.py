"""Words for the Kaggle page: description, file and column notes, licence, tags and sources.

A new version is due each month: pull the latest notices, run `python -m dataset.build`, look at data/kaggle, then
`kaggle datasets version -p data/kaggle -m "Data to 31 January 2027"`.

Kaggle's upload tool does not save the column notes, so after each new version enter them on the dataset page
(Data Explorer, pencil next to "About this file", with all columns shown) and check that the usability score is 10.
Sources, update frequency and file notes are saved only by `kaggle datasets metadata --update`, which wants the
licence as "Attribution 4.0 International (CC BY 4.0)" instead of the short name that uploads take.
"""

import pandas as pd

ID = "halcyonvector/product-recalls-matched-us-eu-uk-canada"
TITLE = "Product Recalls Matched: US, EU, UK and Canada"  # 6 to 50 characters
SUBTITLE = "47,000 safety recalls since 2011, with the same product linked across borders"  # 20 to 80
CODES = (("us", "US"), ("ca", "Canadian"), ("eu", "EU"), ("uk", "UK"))

FILES = {
    "notices.csv": ("One row per recall or safety notice published by one of the four regulators.", {
        "notice_id": "Identifier: the regulator's code and its own number or page name",
        "product_id": "Product the notice belongs to, see products.csv. Empty when repeats_uk_notice is true",
        "regulator": "US (CPSC), CA (Health Canada), EU (Safety Gate) or UK (OPSS)",
        "date": "Day the notice was published. For the EU, the day of the weekly report",
        "title": "Title of the notice. For the EU, built from the product, brand and name",
        "product": "Product name as published",
        "brand": "Brand, read from the brand field or the title. Empty when none is given",
        "category": "One of 11 product groups shared by all four regulators",
        "category_predicted": "True when the group was predicted by a classifier, because the US publishes no category",
        "category_published": "The regulator's own category. Empty for the US",
        "hazards": "Hazard types found in the notice by keyword, separated by ' | '. For the US and Canada, sentences that only count incidents are ignored for 'Falls and injuries'. Empty when none was recognised",
        "risk_level": "Risk level as published. EU and UK only",
        "origin": "Country of origin as published",
        "origin_country": "Country of origin with spellings of China, Hong Kong, Taiwan and Turkey made the same. Empty when unknown",
        "notifying_country": "Country that filed the alert. EU only",
        "units_us": "Units sold in the United States, when the notice says so. US and Canadian notices only",
        "units_canada": "Units sold in Canada, when the notice says so. US and Canadian notices only",
        "models": "Model numbers found in the notice, separated by ' | '. At most 40",
        "barcodes": "Barcodes (GTIN, padded to 14 digits), separated by ' | '. Read as text to keep the leading zeros",
        "amazon_asins": "Amazon product codes found in the notice, separated by ' | '",
        "description": "Description of the product, cut at 900 characters. Empty for Canada, see the licence notes",
        "repeats_uk_notice": "True for EU alerts filed by the UK for Northern Ireland, which repeat UK notices. Leave these out when comparing regulators",
        "reference": "The regulator's reference number", "url": "Link to the official notice",
    }),
    "products.csv": ("One row per product, with the day each regulator first acted. Built by matching notices.", {
        "product_id": "Identifier: P- and the id of the product's first notice",
        "name": "Short product name", "category": "Product group of the first notice, see notices.csv",
        "hazards": "Hazard types in the first notice, separated by ' | '", "first_date": "Day of the first notice from any regulator",
        "first_regulator": "Regulator that published first. Joined with + when several published on the same day",
        "regulator_count": "How many of the four regulators have a matching notice, 1 to 4",
        **{f"date_{c}": f"Day of the first {n} notice. Empty when no match was found" for c, n in CODES},
        **{f"days_to_{c}": f"Days from first_date to the first {n} notice" for c, n in CODES},
        **{f"notice_id_{c}": f"First {n} notice, see notices.csv" for c, n in CODES},
    }),
    "matching_pairs.csv": ("Pairs of notices with a known answer, for testing product matching.", {
        "notice_id_a": "First notice, see notices.csv", "notice_id_b": "Second notice, see notices.csv", "title_a": "Title of the first notice",
        "title_b": "Title of the second notice", "regulators": "The two regulators",
        "label": "same (same product), related (close relative, such as another model) or different",
        "label_source": "regulator_link (the US and Canadian notices link to each other), read_matched (a link made by the matcher, read by hand) or read_near_miss (just under the cut-off, read by hand)",
        "matcher_score": "Score from this project's matcher, 0 to 1. Notices were linked from 0.6 up. It was trained on the regulator_link rows",
    }),
}  # fmt: skip

SOURCES = (
    "US Consumer Product Safety Commission, Recall API (US federal government work): "
    "https://www.cpsc.gov/Recalls/CPSC-Recalls-Application-Program-Interface-API-Information\n"
    "Health Canada, recalls and safety alerts (Open Government Licence - Canada): "
    "https://open.canada.ca/data/en/dataset/d38de914-c94c-429b-8ab1-8776c31643e3\n"
    "European Commission, Safety Gate weekly reports (CC BY 4.0): https://ec.europa.eu/safety-gate-alerts/screen/webReport\n"
    "UK Office for Product Safety and Standards (Open Government Licence v3.0): "
    "https://www.gov.uk/product-safety-alerts-reports-recalls"
)


def description(t: dict, facts: dict) -> str:
    n, p, m = t["notices.csv"], t["products.csv"], t["matching_pairs.csv"]
    count = n.regulator.value_counts()
    linked = int((p.regulator_count > 1).sum())
    read = m[m.label_source == "read_matched"]
    same = int((read.label == "same").sum())
    last = pd.Timestamp(facts["today"]).strftime("%d %B %Y").lstrip("0")
    return f"""When a power bank catches fire in one country, how long until the next country recalls it?

Regulators publish recalls separately, in different formats, with no shared product number. This dataset puts **{len(n):,} notices** from the United States, Canada, the European Union and the United Kingdom into one table and works out which ones are about the same product. **{linked:,} products** were found in more than one market, and {int((p.regulator_count == 4).sum())} in all four.

See it as a page: [Cross-Border Recall Tracker](https://halcyonvector.github.io/Cross-Border-Recall-Tracker/). Method and code: [GitHub](https://github.com/HalcyonVector/Cross-Border-Recall-Tracker).

## What is inside

| File | One row is | Rows |
|---|---|---|
| `notices.csv` | A recall or safety notice | {len(n):,} |
| `products.csv` | A product, with the day each regulator first acted | {len(p):,} |
| `matching_pairs.csv` | Two notices with a known answer: same product or not | {len(m):,} |

| Regulator | Notices | From |
|---|---|---|
| EU, Safety Gate | {count.EU:,} | 2011 |
| US, CPSC | {count.US:,} | 2011 |
| Canada, Health Canada | {count.CA:,} | 2011 |
| UK, OPSS | {count.UK:,} | 2021 |

Data to {last}. It covers consumer products such as toys, electronics, clothing, cosmetics and furniture. Vehicles, food, medicines and medical devices are not included.

## Things to try

- Who usually acts first, and how long do the others take?
- Which hazards are growing, and in which kinds of product?
- Can you beat the matcher on `matching_pairs.csv`?
- Can the text of a notice predict its hazard or risk level?

## Read this before using it

- **Matches are estimates.** Of {len(read)} links read by hand, {same} were the same product ({same / len(read):.0%}). Missing links are more common than wrong ones, so an empty date means no match was found, not that the product was never recalled there.
- **Do not compare raw counts between regulators.** They have different duties, and the EU figure is filed by about 30 countries. More notices does not mean less safe products.
- **Compare all four only from 2021,** when the UK data starts.
- **Leave out `repeats_uk_notice` rows** when timing the EU against the UK.
- **US categories are predicted.** On Canadian notices held out of training, the classifier picked the right group {facts["group_accuracy"]:.0%} of the time.
- **Hazards, models and barcodes are read from text** by rules and can be wrong or missing. Compare hazards within one regulator, not between them, because each words its notices differently.
- **Each version is a snapshot.** Notices are corrected and withdrawn. Check the `url` before saying anything about a company or product, and never use this file to decide whether something is safe.

## Updates

A new version comes out each month. The matching is worked out again each time, so `notice_id` stays the same but a `product_id` can change when an earlier notice for the same product turns up.

## Licence and credit

The compiled dataset is shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Please credit Sagnik (HalcyonVector) and the four publishers:

- **United States:** Consumer Product Safety Commission, a work of the US federal government.
- **Canada:** Contains information licensed under the [Open Government Licence - Canada](https://open.canada.ca/en/open-government-licence-canada). Dates, model numbers, barcodes and unit counts were read from the notice pages. The text of those pages is under other terms and is not included.
- **European Union:** © European Union, Safety Gate, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Reformatted, shortened and combined with other sources.
- **United Kingdom:** Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

No photographs are included. Company contact details, email addresses and phone numbers were removed where found. Brand names belong to their owners. This is a student project and is not connected to or endorsed by any of these agencies.
"""


def kind(s: pd.Series) -> str:
    if s.name == "date" or s.name.startswith(("date_", "first_date")):
        return "datetime"
    if pd.api.types.is_bool_dtype(s):
        return "boolean"
    if pd.api.types.is_integer_dtype(s):
        return "integer"
    return "number" if pd.api.types.is_float_dtype(s) else "string"


def metadata(tables: dict, facts: dict) -> dict:
    resources = []
    for name, (about, columns) in FILES.items():
        if list(columns) != list(tables[name].columns):
            raise SystemExit(f"{name}: columns and notes differ: {set(columns) ^ set(tables[name].columns)}")
        fields = [{"name": c, "description": d, "type": kind(tables[name][c])} for c, d in columns.items()]
        resources.append({"path": name, "description": about, "schema": {"fields": fields}})
    return {
        "title": TITLE, "id": ID, "subtitle": SUBTITLE, "description": description(tables, facts),
        "licenses": [{"name": "CC-BY-4.0"}],
        "keywords": ["public safety", "government", "retail and shopping", "europe", "nlp"],
        "expectedUpdateFrequency": "monthly", "userSpecifiedSources": SOURCES, "resources": resources,
    }  # fmt: skip
