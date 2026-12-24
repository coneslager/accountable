from fastapi import APIRouter, Request

from ..schemas import DealIn, DealPatch, MoveIn
from ..services import deals as svc
from ..services import deletes
from .common import jsonable, tx

router = APIRouter()


@router.get("/deals")
def list_deals(request: Request):
    with tx(request) as conn:
        return jsonable(svc.list_deals(conn))


@router.post("/deals", status_code=201)
def create_deal(body: DealIn, request: Request):
    with tx(request) as conn:
        return jsonable(svc.create_deal(conn, body.model_dump()))


@router.get("/deals/pipeline")
def pipeline(request: Request):
    with tx(request) as conn:
        return jsonable(svc.pipeline(conn))


@router.get("/deals/{deal_id}")
def read_deal(deal_id: int, request: Request):
    with tx(request) as conn:
        return jsonable(svc.require_deal(conn, deal_id))


@router.patch("/deals/{deal_id}")
def update_deal(deal_id: int, body: DealPatch, request: Request):
    with tx(request) as conn:
        patch = body.model_dump(exclude_unset=True)
        for required in ("name", "organization_id", "stage", "value_cents"):
            if required in patch and patch[required] is None:
                patch.pop(required)
        return jsonable(svc.update_deal(conn, deal_id, patch))


@router.post("/deals/{deal_id}/move")
def move_deal(deal_id: int, body: MoveIn, request: Request):
    with tx(request) as conn:
        return jsonable(svc.move_deal(conn, deal_id, body.stage, body.index))


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int, request: Request):
    with tx(request) as conn:
        deletes.delete_deal(conn, deal_id)
