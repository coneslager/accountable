from typing import Optional

from fastapi import APIRouter, Request
from sqlalchemy import delete, insert, select, update

from .. import clock
from ..db import activities, contacts, deals
from ..schemas import ActivityIn, ActivityPatch
from ..services import activities as svc
from ..services.deals import RuleError
from .common import jsonable, to_naive_utc, tx

router = APIRouter()


def _require(conn, activity_id: int) -> dict:
    a = svc.get_activity(conn, activity_id)
    if a is None:
        raise RuleError("That activity no longer exists.", 404)
    return a


def _check_links(conn, contact_id, deal_id):
    if contact_id is None and deal_id is None:
        raise RuleError("Link the activity to a contact or a deal.")
    if contact_id is not None and conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
        raise RuleError("Choose a contact that exists.")
    if deal_id is not None and conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
        raise RuleError("Choose a deal that exists.")


@router.get("/activities")
def list_activities(
    request: Request,
    contact_id: Optional[int] = None,
    deal_id: Optional[int] = None,
    organization_id: Optional[int] = None,
):
    with tx(request) as conn:
        return jsonable(svc.list_activities(conn, contact_id, deal_id, organization_id))


@router.post("/activities", status_code=201)
def create_activity(body: ActivityIn, request: Request):
    with tx(request) as conn:
        _check_links(conn, body.contact_id, body.deal_id)
        now = clock.now()
        values = body.model_dump()
        values["occurred_at"] = to_naive_utc(body.occurred_at) or now
        res = conn.execute(insert(activities).values(**values, created_at=now, updated_at=now))
        return jsonable(_require(conn, res.inserted_primary_key[0]))


@router.patch("/activities/{activity_id}")
def update_activity(activity_id: int, body: ActivityPatch, request: Request):
    with tx(request) as conn:
        current = _require(conn, activity_id)
        if current["type"] == "stage_change":
            raise RuleError("Stage changes are recorded by the app and can't be edited.", 409)
        values = body.model_dump(exclude_unset=True)
        for required in ("type", "description", "occurred_at", "done"):
            if required in values and values[required] is None:
                values.pop(required)
        if "occurred_at" in values:
            values["occurred_at"] = to_naive_utc(values["occurred_at"])
        _check_links(conn, values.get("contact_id", current["contact_id"]), values.get("deal_id", current["deal_id"]))
        conn.execute(update(activities).where(activities.c.id == activity_id).values(**values, updated_at=clock.now()))
        return jsonable(_require(conn, activity_id))


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int, request: Request):
    with tx(request) as conn:
        _require(conn, activity_id)
        conn.execute(delete(activities).where(activities.c.id == activity_id))
