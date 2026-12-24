"""Draw the cover: every product recalled in two or more markets, as a line from its first notice to the next."""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from matplotlib.collections import LineCollection

LANES = {"us": 3, "ca": 2, "uk": 1, "eu": 0}
NAMES = {"us": "United States", "ca": "Canada", "uk": "United Kingdom", "eu": "European Union"}
COLOURS = {"us": "#e0812f", "ca": "#d3162b", "uk": "#2f7d4a", "eu": "#2f66b5"}


def draw(products: pd.DataFrame, path: Path) -> None:
    p = products[(products.regulator_count > 1) & (products.first_date >= "2021")]
    fig = plt.figure(figsize=(14, 7), dpi=100, facecolor="#f2f7f1")
    ax = fig.add_axes((0.17, 0.09, 0.8, 0.82))
    for r in LANES:
        seen = pd.to_datetime(p[f"date_{r}"].dropna()).map(pd.Timestamp.toordinal)
        ax.vlines(seen, LANES[r] - 0.09, LANES[r] + 0.09, color="#22323a", lw=0.7, alpha=0.55, zorder=3)
    for r, colour in COLOURS.items():
        lines = []
        for q in p[p.first_regulator.str.split("+").str[0] == r.upper()].itertuples():
            stops = sorted(
                (pd.Timestamp(d).toordinal(), LANES[s]) for s in LANES if isinstance(d := getattr(q, f"date_{s}"), str)
            )
            lines += [[a, b] for a, b in zip(stops, stops[1:], strict=False)]
        ax.add_collection(LineCollection(lines, colors=colour, linewidths=1.3, alpha=0.42))
    for r, y in LANES.items():
        ax.text(-0.02, y, NAMES[r], transform=ax.get_yaxis_transform(), ha="right", va="center", fontsize=19, color="#16252c")
    ax.set_xlim(pd.Timestamp("2021-01-01").toordinal(), pd.Timestamp(products.first_date.max()).toordinal())
    ax.set_ylim(-0.3, 3.3)
    ax.axis("off")
    fig.savefig(path, facecolor=fig.get_facecolor())
    plt.close(fig)
