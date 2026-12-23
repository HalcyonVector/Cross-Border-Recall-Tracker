"""Turn linked notices into products, and measure who acted first and how much later the others did."""

import numpy as np
import pandas as pd

from recalls.link import REGULATORS
from recalls.text import plain

#: Day from which each regulator's notices are complete in this data.
COVERAGE = {"US": "2011-01-01", "CA": "2011-01-01", "EU": "2011-01-01", "UK": "2021-01-01"}
#: CPSC does not regulate cosmetics (the FDA does), so a cosmetic missing there means nothing.
OUT_OF_SCOPE = {"US": {"Cosmetics"}}


def day(date: str) -> int:
    return pd.Timestamp(date).toordinal()


def products(notices: pd.DataFrame) -> pd.DataFrame:
    """One row per linked product: its first notice, and the first day and notice from each regulator."""
    n = notices.sort_values(["day", "id"])
    first = n.drop_duplicates(["product_id", "regulator"])
    days = first.pivot(index="product_id", columns="regulator", values="day").reindex(columns=REGULATORS)
    rows = first.pivot(index="product_id", columns="regulator", values="row").reindex(columns=REGULATORS)
    lead = n.drop_duplicates("product_id").set_index("product_id")
    out = lead[["row", "regulator", "day", "date", "group", "title", "brand"]].rename(columns={"regulator": "leader"})
    out["regulators"] = days.notna().sum(axis=1)
    # Joint notices come out on the same day, so a product can have more than one leader.
    joint = days.reindex(out.index).eq(out.day, axis=0)
    out["leaders"] = ["+".join(r for r, first in zip(REGULATORS, row, strict=True) if first) for row in joint.to_numpy()]
    return out.join(days.add_prefix("day_")).join(rows.add_prefix("row_")).reset_index()


def comparable(p: pd.DataFrame, a: str, b: str) -> pd.Series:
    """Products first seen after both regulators' data starts, in a product group both of them cover."""
    start = max(day(COVERAGE[a]), day(COVERAGE[b]))
    blocked = OUT_OF_SCOPE.get(a, set()) | OUT_OF_SCOPE.get(b, set())
    return (p.day >= start) & ~p.group.isin(blocked)


def pair_lags(p: pd.DataFrame, a: str, b: str) -> pd.Series:
    """Days from regulator a's first notice to b's. Negative when b acted first."""
    both = p[comparable(p, a, b) & p[f"day_{a}"].notna() & p[f"day_{b}"].notna()]
    return (both[f"day_{b}"] - both[f"day_{a}"]).astype(int)


def summary(lag: pd.Series) -> dict:
    """Who acted first, and the usual delay when the two did not act within the same week."""
    apart = lag[lag.abs() > 7]
    return {
        "n": len(lag),
        "a_first": int((lag > 7).sum()),
        "same_week": int((lag.abs() <= 7).sum()),
        "b_first": int((lag < -7).sum()),
        "median_after_a": quantile(lag[lag > 7], 0.5),
        "median_after_b": quantile(-lag[lag < -7], 0.5),
        "p75_after_a": quantile(lag[lag > 7], 0.75),
        "p75_after_b": quantile(-lag[lag < -7], 0.75),
        "median_apart": quantile(apart.abs(), 0.5),
    }


def quantile(values: pd.Series, q: float) -> int | None:
    return int(round(values.quantile(q))) if len(values) >= 5 else None


def wilson(hits: int, total: int) -> tuple[float, float, float]:
    """Share with its 95% Wilson interval."""
    if not total:
        return (0.0, 0.0, 0.0)
    z, share = 1.96, hits / total
    centre = (share + z * z / (2 * total)) / (1 + z * z / total)
    half = z * np.sqrt(share * (1 - share) / total + z * z / (4 * total * total)) / (1 + z * z / total)
    return (share, float(centre - half), float(centre + half))


def kaplan_meier(time: np.ndarray, event: np.ndarray, horizons: list[int]) -> dict[int, float]:
    """Share of products the other regulator has acted on by each horizon, allowing for recent ones still open."""
    order = np.argsort(time)
    time, event = np.asarray(time)[order], np.asarray(event)[order]
    survival, out, at = 1.0, {}, 0
    for horizon in sorted(horizons):
        while at < len(time) and time[at] <= horizon:
            same = at + np.searchsorted(time[at:], time[at], side="right")
            survival *= 1 - event[at:same].sum() / (len(time) - at)
            at = same
        out[horizon] = 1 - survival
    return out


def follow_table(p: pd.DataFrame, notices: pd.DataFrame, today: int) -> pd.DataFrame:
    """One row per product and regulator that had not acted by the end of the first day.

    `time` is days until that regulator acted, or until today if it has not. Everything else is known
    on the first day.
    """
    n = notices
    parts = []
    acted = p[[f"day_{r}" for r in REGULATORS]].to_numpy()
    first_day = acted <= p.day.to_numpy()[:, None]
    for k, target in enumerate(REGULATORS):
        start, blocked = day(COVERAGE[target]), OUT_OF_SCOPE.get(target, set())
        use = ~first_day[:, k] & (p.day >= start).to_numpy() & ~p.group.isin(blocked).to_numpy() & (p.day < today).to_numpy()
        q = p[use]
        when = q[f"day_{target}"].to_numpy(dtype=float)
        lead = n.loc[q.row]
        parts.append(pd.DataFrame({
            "product_id": q.product_id.to_numpy(), "row": q.row.to_numpy(), "leader": q.leader.to_numpy(), "leaders": q.leaders.to_numpy(), "target": target,
            "day": q.day.to_numpy(), "time": np.where(np.isnan(when), today, when) - q.day.to_numpy(), "event": ~np.isnan(when),
            "group": q.group.to_numpy(), "already": first_day[use].sum(axis=1),
            "brand": [main_brand(b, f) for b, f in zip(lead.brand, lead.firms, strict=True)],
            "origin": [origin(o) for o in lead.origin], "hazards": lead.hazards.to_numpy(),
            "sold_there": [bool((u or {}).get(target)) for u in lead.units],
            "barcode": lead.gtins.map(bool).to_numpy(), "model": lead.models.map(bool).to_numpy(),
            "online": lead.description.str.contains(r"online|amazon|ebay|temu|shein|aliexpress", case=False).to_numpy(),
        }))  # fmt: skip
    return pd.concat(parts, ignore_index=True)


def main_brand(brand: str | None, firms: list[str]) -> str:
    return plain(brand) or (plain(firms[0]) if firms else "")


def origin(text: str | None) -> str:
    text = plain(text)
    for name, words in {
        "China": ("china", "hong kong"), "North America": ("united states", "canada", "mexico", "usa"),
        "Other Asia": ("taiwan", "vietnam", "india", "thailand", "indonesia", "japan", "korea", "bangladesh", "malaysia"),
        "Europe": ("germany", "italy", "france", "poland", "kingdom", "spain", "netherlands", "turkey", "sweden", "austria"),
    }.items():  # fmt: skip
        if any(w in text for w in words):
            return name
    return "Unknown or other"
