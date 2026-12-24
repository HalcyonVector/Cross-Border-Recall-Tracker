# Cross-Border Recall Tracker: Recalled Here Today. There, When?

When a stroller is recalled in the US, how long until Canada, the EU or the UK recalls the same one? No regulator publishes the answer, because each one numbers, names and describes products in its own way. This project collects 46,629 consumer product notices from four regulators since 2011, works out which ones are about the same product, and measures who acted first, how long the others took, and which known sales across a border have no matching notice.

Built with Python, pandas and scikit-learn for the matching and analysis, and React with Astryx for the page that explores it, on open data from the US CPSC, Health Canada, EU Safety Gate and the UK Office for Product Safety and Standards.

> **What it's for:** look up a product and see where else it was recalled and when, or see how far four safety systems that watch the same shelves act together.

**Live page:** [halcyonvector.github.io/Cross-Border-Recall-Tracker](https://halcyonvector.github.io/Cross-Border-Recall-Tracker/)

**Dataset:** [Product Recalls Matched: US, EU, UK and Canada on Kaggle](https://www.kaggle.com/datasets/halcyonvector/product-recalls-matched-us-eu-uk-canada), with a [starter notebook](https://www.kaggle.com/code/halcyonvector/who-recalls-a-product-first)

![A baggage scanner drawn as a conveyor belt. Closed boxes wait on either side and the one inside shows an X-ray drawing of a mountain bike marked "Falls and injuries". Below, day counters show that Canada acted on day 0, the US on day 7 and the UK on day 11, with no matching EU notice.](docs/screenshots/scanner.jpg)

![Four inspection trays for Canada, the UK, the US and the EU. A year after a recall in the US, most products are still specks in the US tray, hundreds of small product drawings have reached Canada, and a few dozen the UK and EU.](docs/screenshots/a-year-later.jpg)

---

## Disclaimer

This is an independent student project. It is not safety advice and no regulator runs or endorses it. "No matching notice found" does not mean that a product is on sale, that it is unsafe there, or that a regulator failed: it may never have been sold there, another agency may be responsible, or the match may have been missed. Check the official notice before you act.

---

## Findings

Figures are for products first recalled since 2021, when all four sources overlap, unless noted. Data to 23 December 2026.

- **The US and Canada act together. The rest do not.** Of 617 products recalled in both, 410 (66%) came out in the same week. Between the EU and the UK it was 27 of 267 (10%).
- **When the US and Canada do not act together, the US is usually first.** It led 161 times and Canada 46. Canada then took a median of 39 days, the US 57.
- **The UK published before the EU more often than the reverse:** 166 times against 74. The EU date is the weekly report, which adds some days.
- **Few recalls cross the Atlantic.** Within a year of a US recall, 27% of products have a matching Canadian notice, 4.1% a UK one and 1.1% an EU one. From the EU, 0.4% reach the UK and about 0.1% the US. Many of these products were never sold abroad.
- **Only 30 products were recalled by all four.**
- **Where sales across the border are stated, a notice nearly always exists.** Since 2011, 1,159 of 1,183 US notices that give a figure for units sold in Canada have a Canadian counterpart (98.0%, 95% interval 97.0 to 98.6). In the other direction it is 1,015 of 1,025 (99.0%). Most of these are joint recalls, so a high share is expected. The 34 exceptions are listed on the page.
- **Which regulator went first says almost everything about who follows.** A model with brand, hazard, category, origin and past behaviour ranks cases barely better than the plain rate for each pair of regulators (AUC 0.882 against 0.877 at 90 days). Its chances are well calibrated: 207 follow-ups expected in the test period, 196 seen.

---

## Features

### The scanner

- Real products recalled in more than one market pass through a baggage scanner one at a time. A beam passes over the box and turns it into an X-ray drawing, the scanner marks the hazard, and four counters run until each country's own notice came out.
- The drawings show the kind of product, not the actual item. Colours follow baggage scanners: orange for cloth, wood and food-like matter, green for plastics, blue for metal.

### Crossings

- Every product recalled since 2021 on one screen, most of them in a single market.
- A year in about 15 seconds: choose where a product was recalled first and watch the drawings leave on the day another market acted, with the share followed after 30 days, 90 days and a year.
- The same drawings stacked by the days between two notices, for all six pairs of regulators. Point at one to read it.

### Product look-up

- Search all 2,070 matched products by name, take one out of its tray and see its time line with a link to every notice. Searches are kept in the address, so they can be shared.

### Known gaps

- Products with stated sales in the US or Canada and no counterpart notice found there, drawn next to their empty outline.

### Waiting now

- Notices from the last 45 days with the chance that another regulator follows. Even the likeliest is about 15 in 100.

---

## Data Source

| Source | What it gives | Notices |
| --- | --- | --- |
| [US CPSC Recall API](https://www.cpsc.gov/Recalls/CPSC-Recalls-Application-Program-Interface-API-Information) | Recalls with products, units, barcodes and related Canadian links | 5,016 |
| [Health Canada recalls](https://recalls-rappels.canada.ca/en) | Open data feed, plus each notice page for dates, barcodes, models and units per country | 4,074 |
| [EU Safety Gate](https://ec.europa.eu/safety-gate-alerts/screen/webReport) | Weekly report files | 33,622 |
| [UK OPSS](https://www.gov.uk/product-safety-alerts-reports-recalls) | Notices through the GOV.UK content API | 3,917 |

What had to be cleaned:

- **Canada's feed has no publication date,** only the last update, so dates are read from the notice pages.
- **The EU data includes alerts filed by the UK** for Northern Ireland. 789 repeat a UK notice and would have made the EU look as if it followed the UK, so they are left out.
- **The UK loaded its 2021 notices in bulk** in March 2022, so their web dates are not when they were issued. The date in the notice is used instead.
- **Second recalls of the same product** are split into separate cases when a new regulator joins more than 120 days later.
- **Unit counts** are written many ways ("about 2.1 million", "1 200", "300 mL bottles"), so the parser is tested on each.

US federal data is in the public domain. Canadian data is used under the [Open Government Licence - Canada](https://open.canada.ca/en/open-government-licence-canada) and contains information licensed under it. UK data contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). EU data is © European Union and reused under its [reuse policy](https://commission.europa.eu/legal-notice_en).

---

## Tech Stack

- **Collection and cleaning:** Python 3.12, httpx, selectolax, pandas
- **Matching and models:** scikit-learn, SciPy, RapidFuzz
- **Page:** React 19, Astryx, Vite, Canvas and SVG drawings
- **Checks:** pytest, Ruff

---

## Prerequisites

- Python 3.12 or newer
- Node.js 24 or newer

---

## Quick Start

```
git clone https://github.com/HalcyonVector/Cross-Border-Recall-Tracker.git
cd Cross-Border-Recall-Tracker
python -m venv .venv
.venv/Scripts/activate
pip install -e .[dev]
```

On macOS or Linux, activate with `source .venv/bin/activate`.

Rebuild every figure from the stored notices, or leave out the flag to fetch new notices first:

```
python -m recalls --no-fetch
```

Open the page:

```
cd site
npm install
npm run dev
```

---

## Project Structure

```
recalls/          fetch, parse, link, lags, predict, log, export
data/notices/     cleaned notices, one file per regulator and month
data/labels/      pairs of notices read by hand
data/predictions/ log of every chance given, before the outcome is known
site/             the page and the figures it reads
dataset/          the public dataset and its starter notebook
tests/            parsing, matching and analysis tests
```

---

## Architecture

1. **Fetch.** New and changed notices are downloaded from the four publishers.
2. **Parse.** Each becomes one row: date, product, brand, barcodes, model numbers, hazard, origin, units and where they were sold.
3. **Find candidates.** Notices that share a barcode, a rare model number or similar wording are paired: 136,636 pairs instead of hundreds of millions.
4. **Score.** A logistic regression learns from 1,149 pairs that US and Canadian notices link to each other themselves. It never sees dates or unit counts, so neither can shape the results.
5. **Group.** Average-link clustering joins pairs into products. Pairs read by hand are fixed.
6. **Measure.** Lags are signed days between first notices. Follow-up shares use Kaplan-Meier, so recent products count only for the time they have been watched.
7. **Predict.** A discrete-time hazard model is averaged with the plain rate per pair. Each chance goes into a hash-chained log before the outcome is known, so later scoring cannot be edited unnoticed.

A scheduled GitHub Actions job runs these steps twice a week, commits the new notices and publishes the page to GitHub Pages.

---

## Validation

- **Against the regulators' own links:** 93% precision and 89% recall on declared US and Canada pairs held out of training.
- **By reading:** 240 of the model's other links, 40 for each pair of regulators, were read side by side. 223 were the same product (92.9%, 95% interval 89.0 to 95.5), 11 were close relatives and 6 were wrong. US and EU links are the weakest, at 33 of 40.
- **Near misses:** of 48 pairs just under the cut-off, 24 were the same product, so links are undercounted.
- **With data the model never saw:** unit counts agree within 10% for 82% of its US and Canada links, 93% of declared links and 2% of random pairs.
- **Chances:** trained on cases before 2025 and tested on those since.

Run the tests with:

```
pytest
```

---

## Honest Limitations

- **Missing links are more common than wrong ones,** most of all between the EU and the UK, where notices often name no brand or model. Treat follow-up shares as low estimates.
- **Most notices do not say where else a product was sold.** Only US and Canadian notices do so often enough to call a missing notice a gap.
- **The matcher learned from US and Canadian pairs only.** The hand-read sample is the check on the other pairs, and one reader labelled it.
- **Dates are publication dates.** The EU date is the weekly report, and a company may have warned buyers earlier.
- **Cosmetics are left out of the US comparisons,** because the CPSC does not cover them.
- **Vehicles, food, medicines and medical devices are not covered.** Australia is missing because its recall site refuses automated access.
- **The follow-up chances are low and only roughly ranked.** Most open cases will never be followed.

---

## Suggested Future Features

- Use the photographs in EU and UK notices to match products that have no brand or model.
- Have a second person read the sample and report how often both agree.
- Score the prediction log publicly once a year of outcomes is in.
- Add Australia if its regulator publishes an open feed.

---

## Author

**Sagnik**

GitHub: [@HalcyonVector](https://github.com/HalcyonVector)

---

## License

Code is under the [MIT License](LICENSE). The notices belong to their publishers and keep the licences listed under Data Source.
