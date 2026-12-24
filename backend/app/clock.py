"""One place that knows what "today" is, so tests can fix it."""
import os
from datetime import date, datetime, timezone


def today() -> date:
    override = os.environ.get("ACCOUNTABLE_TODAY")
    if override:
        return date.fromisoformat(override)
    return date.today()


def now() -> datetime:
    """Current UTC time as a naive datetime. With a fixed today, the time is noon on that day."""
    override = os.environ.get("ACCOUNTABLE_TODAY")
    if override:
        d = date.fromisoformat(override)
        return datetime(d.year, d.month, d.day, 12, 0, 0)
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)
