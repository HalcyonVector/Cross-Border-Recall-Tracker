"""Write the starter notebook: python -m dataset.notebook. Run its cells with --check."""

import json
import os
import sys
from pathlib import Path

CELLS = [
("md", """# Who recalls a product first?

The same product is often recalled in several countries, but no one publishes which notices belong together. This dataset does the matching. The notebook answers four questions:

1. When two regulators recall the same product, who is first?
2. How long do the others take?
3. How have the hazards in EU alerts changed?
4. How far do barcodes alone get you in matching products?"""),
("code", """from itertools import combinations
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

# finds the files on Kaggle, or in the folder you run this from
DATA = next((p.parent for p in Path("/kaggle/input").rglob("matching_pairs.csv")), Path("."))
NAMES = {"us": "US", "ca": "Canada", "eu": "EU", "uk": "UK"}
ORANGE, GREY, BLUE, INK = "#e0812f", "#c9d1cd", "#2f66b5", "#16252c"
plt.rcParams.update({"figure.dpi": 110, "axes.spines.top": False, "axes.spines.right": False, "text.color": INK})

# barcodes have leading zeros, so read them as text
notices = pd.read_csv(DATA / "notices.csv", parse_dates=["date"], dtype={"barcodes": str, "models": str, "reference": str}, low_memory=False)
products = pd.read_csv(DATA / "products.csv", parse_dates=["first_date"])
pairs = pd.read_csv(DATA / "matching_pairs.csv")
print(f"{len(notices):,} notices, {len(products):,} products, {(products.regulator_count > 1).sum():,} in more than one market")
products[products.regulator_count == 4][["name", "first_regulator", "date_us", "date_ca", "date_eu", "date_uk"]].tail()"""),
("md", """## 1. Who is first?

Only products first recalled since 2021 are used, because the UK data starts then. Cosmetics are left out of the US pairs, since the US agency here does not cover them. Two notices within seven days of each other count as the same week."""),
("code", """recent = products[products.first_date >= "2021-01-01"]
rows, lags = [], {}
for a, b in combinations(NAMES, 2):
    both = recent.dropna(subset=[f"days_to_{a}", f"days_to_{b}"])
    if a == "us":
        both = both[both.category != "Cosmetics"]
    lag = both[f"days_to_{b}"] - both[f"days_to_{a}"]        # positive: a was first
    lags[a, b] = lag
    rows.append((f"{NAMES[a]} and {NAMES[b]}", (lag > 7).sum(), (lag.abs() <= 7).sum(), (lag < -7).sum()))
first = pd.DataFrame(rows, columns=["pair", "first-named acted first", "same week", "second-named acted first"]).set_index("pair")

share = first.div(first.sum(axis=1), axis=0)[::-1]
fig, ax = plt.subplots(figsize=(9, 3.8))
left = 0
for column, colour in zip(share, (ORANGE, GREY, BLUE)):
    ax.barh(share.index, share[column], left=left, color=colour, label=column)
    left = left + share[column]
for y, pair in enumerate(share.index):
    ax.text(1.01, y, f"n = {first.loc[pair].sum()}", va="center")
ax.xaxis.set_major_formatter(lambda v, _: f"{v:.0%}")
ax.legend(ncols=3, loc="lower center", bbox_to_anchor=(.5, 1), frameon=False)
ax.set_xlabel("Share of products recalled by both")
plt.show()
first"""),
("md", """The US and Canada mostly act together. The other pairs rarely do. EU dates are those of the weekly report, which makes the EU look a few days slower than it is.

## 2. How long do the others take?

Median days between the two notices, for products that were not recalled in the same week."""),
("code", """wait = pd.DataFrame(index=NAMES.values(), columns=NAMES.values(), dtype=float)
size = wait.copy()
for (a, b), lag in lags.items():
    wait.loc[NAMES[a], NAMES[b]], size.loc[NAMES[a], NAMES[b]] = lag[lag > 7].median(), (lag > 7).sum()
    wait.loc[NAMES[b], NAMES[a]], size.loc[NAMES[b], NAMES[a]] = -lag[lag < -7].median(), (lag < -7).sum()

fig, ax = plt.subplots(figsize=(6, 4.6))
ax.imshow(wait, cmap="Oranges", vmin=0)
for i, r in enumerate(wait.index):
    for j, c in enumerate(wait.columns):
        if i != j:
            dark = wait.loc[r, c] > wait.max().max() * .6
            ax.text(j, i, f"{wait.loc[r, c]:.0f} days\\nn = {size.loc[r, c]:.0f}", ha="center", va="center", color="white" if dark else INK)
ax.set_xticks(range(4), wait.columns)
ax.set_yticks(range(4), wait.index)
ax.set_xlabel("Followed by")
ax.set_ylabel("First to act")
ax.spines[:].set_visible(False)
plt.show()"""),
("md", """These are waits for products that *were* followed. Most are not, and an empty date can also mean the match was missed. Small groups deserve little trust.

## 3. How have the hazards in EU alerts changed?

Hazards are found by keyword, and each regulator words its notices differently, so this looks at one regulator only. An alert can name several hazards."""),
("code", """eu = notices[(notices.regulator == "EU") & ~notices.repeats_uk_notice]
year = eu.date.dt.year
flags = eu.hazards.fillna("").str.replace(" | ", "|", regex=False).str.get_dummies("|")
rate = flags.groupby(year).mean()
top = flags.mean().nlargest(6).index

fig, axes = plt.subplots(2, 3, figsize=(10, 5), sharex=True, sharey=True)
for ax, hazard in zip(axes.flat, top):
    ax.plot(rate.index, rate[hazard], color=BLUE, lw=2)
    ax.set_title(hazard, loc="left", fontsize=10)
    ax.set_xticks([2011, 2016, 2021, 2026])
    ax.yaxis.set_major_formatter(lambda v, _: f"{v:.0%}")
    ax.set_ylim(0)
fig.supylabel("Share of the year's EU alerts", fontsize=9)
plt.tight_layout()
plt.show()"""),
("md", """A change can come from what inspectors chose to check that year as much as from the products themselves.

## 4. Do barcodes solve the matching?

`matching_pairs.csv` has pairs with a known answer. How many of the pairs that are the same product share a barcode?"""),
("code", """codes = notices.set_index("notice_id").barcodes.dropna().str.split(" | ", regex=False).map(set).to_dict()
known = pairs.assign(
    both_have_barcodes=[a in codes and b in codes for a, b in zip(pairs.notice_id_a, pairs.notice_id_b)],
    share_a_barcode=[bool(codes.get(a, set()) & codes.get(b, set())) for a, b in zip(pairs.notice_id_a, pairs.notice_id_b)],
)
known[known.label == "same"].groupby("label_source")[["both_have_barcodes", "share_a_barcode"]].agg(["mean", "size"]).round(2)"""),
("md", """Barcodes alone miss most true matches, which is why the matching also uses brands, model numbers and wording.

**Your turn:** build a matcher from the titles and test it on the hand-read rows (`read_matched` and `read_near_miss`). Do not tune on those rows. Remember that they were picked by this project's matcher, so they do not show what every method would miss.

Before naming a product or company, open the notice's `url`. Notices are corrected and withdrawn."""),
]  # fmt: skip


def main() -> None:
    cells = []
    for i, (kind, text) in enumerate(CELLS):
        cell = {
            "cell_type": "markdown" if kind == "md" else "code",
            "id": f"cell-{i}",
            "metadata": {},
            "source": text.splitlines(True),
        }
        cells.append(cell if kind == "md" else cell | {"execution_count": None, "outputs": []})
    spec = {"display_name": "Python 3", "language": "python", "name": "python3"}
    book = {
        "cells": cells,
        "metadata": {"kernelspec": spec, "language_info": {"name": "python"}},
        "nbformat": 4,
        "nbformat_minor": 5,
    }
    Path("dataset/starter.ipynb").write_text(json.dumps(book, indent=1, ensure_ascii=False) + "\n", encoding="utf8", newline="\n")
    if "--check" in sys.argv:
        check(Path(sys.argv[-1]).resolve())


def check(out: Path) -> None:
    """Run every code cell in the dataset folder, print what a notebook would show, and save the charts."""
    import ast

    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    os.chdir("data/kaggle")
    shown = iter(range(99))
    plt.show = lambda: (plt.savefig(out / f"chart{next(shown)}.png", bbox_inches="tight"), plt.close("all"))
    space: dict = {}
    for kind, text in CELLS:
        if kind == "code":
            tree = ast.parse(text)
            last = tree.body.pop() if isinstance(tree.body[-1], ast.Expr) else None
            exec(compile(tree, "cell", "exec"), space)
            value = eval(compile(ast.Expression(last.value), "cell", "eval"), space) if last else None
            if value is not None:
                print(value)


if __name__ == "__main__":
    main()
