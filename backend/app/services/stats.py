"""Every dashboard figure and series (R60 to R66)."""

from datetime import date

from sqlalchemy.engine import Connection

from .. import clock
from . import activities as activities_service
from . import deals as deals_service
from .deals import OPEN_STAGES, STAGES


def month_key(d: date) -> str:
    return f"{d.year:04d}-{d.month:02d}"


def last_months(today: date, n: int = 12) -> list[str]:
    y, m = today.year, today.month
    keys = []
    for _ in range(n):
        keys.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return list(reversed(keys))


def dashboard(conn: Connection) -> dict:
    today = clock.today()
    all_deals = deals_service.list_deals(conn)
    months = last_months(today)
    series: dict[str, dict] = {k: {"month": k, "revenue_cents": 0, "won": 0, "lost": 0} for k in months}
    for d in all_deals:
        if d["close_date"] is None or d["stage"] not in ("won", "lost"):
            continue
        entry = series.get(month_key(d["close_date"]))
        if entry is None:
            continue
        if d["stage"] == "won":
            entry["revenue_cents"] += d["value_cents"]
            entry["won"] += 1
        else:
            entry["lost"] += 1

    this_m, last_m = series[months[-1]], series[months[-2]]
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]

    # Concern 3: value at each stage or any later one. Lost deals are left out.
    order = [s["key"] for s in STAGES if s["key"] != "lost"]
    funnel: list[dict] = []
    for i, key in enumerate(order):
        reached = [d for d in all_deals if d["stage"] in order[i:]]
        funnel.append(
            {
                "stage": key,
                "label": next(s["label"] for s in STAGES if s["key"] == key),
                "value_cents": sum(d["value_cents"] for d in reached),
                "count": len(reached),
            }
        )
    top = funnel[0]["value_cents"] or 0
    for f in funnel:
        f["share"] = (f["value_cents"] / top) if top else 0

    fups = activities_service.follow_ups(conn, today)
    return {
        "today": today,
        "kpis": {
            "revenue_won_cents": this_m["revenue_cents"],
            "revenue_won_last_cents": last_m["revenue_cents"],
            "deals_won": this_m["won"],
            "deals_won_last": last_m["won"],
            "open_value_cents": sum(d["value_cents"] for d in open_deals),
            "open_count": len(open_deals),
            "expected_cents": sum(d["expected_cents"] for d in open_deals),
        },
        "months": [series[k] for k in months],
        "funnel": funnel,
        "follow_ups": fups,
        "overdue_count": sum(1 for f in fups if f["overdue"]),
        "recent_activity": activities_service.list_activities(conn, limit=10),
    }
