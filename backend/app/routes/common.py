from contextlib import contextmanager
from datetime import date, datetime, timezone

from fastapi import Request


@contextmanager
def tx(request: Request):
    """One transaction per request: it commits when the route finishes and rolls back on any error."""
    with request.app.state.engine.begin() as conn:
        yield conn


def jsonable(obj):
    if isinstance(obj, dict):
        return {k: jsonable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [jsonable(v) for v in obj]
    if isinstance(obj, datetime):
        return obj.isoformat() + "Z"
    if isinstance(obj, date):
        return obj.isoformat()
    return obj


def to_naive_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt.replace(microsecond=0)
