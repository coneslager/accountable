from fastapi import APIRouter, Request

from ..services import deletes, stats
from .common import jsonable, tx

router = APIRouter()


@router.get("/dashboard")
def dashboard(request: Request):
    with tx(request) as conn:
        return jsonable(stats.dashboard(conn))


@router.get("/{kind}/{record_id}/delete-impact")
def delete_impact(kind: str, record_id: int, request: Request):
    with tx(request) as conn:
        return deletes.impact(conn, kind, record_id)
