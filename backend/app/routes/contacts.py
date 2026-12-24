from typing import Optional

from fastapi import APIRouter, Request
from sqlalchemy import insert, select, update

from .. import clock
from ..db import contacts, organizations
from ..schemas import ContactIn, ContactPatch, Status
from ..services import deals as deals_service
from ..services import deletes
from ..services.deals import RuleError
from .common import jsonable, tx

router = APIRouter()

_query = select(contacts, organizations.c.name.label("organization_name")).select_from(
    contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
)


def _get(conn, contact_id: int) -> dict:
    row = conn.execute(_query.where(contacts.c.id == contact_id)).first()
    if row is None:
        raise RuleError("That contact no longer exists.", 404)
    return dict(row._mapping)


def _check_org(conn, org_id):
    if org_id is not None and conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first() is None:
        raise RuleError("Choose an organization that exists.")


@router.get("/contacts")
def list_contacts(request: Request, status: Optional[Status] = None):
    with tx(request) as conn:
        q = _query.order_by(contacts.c.name)
        if status:
            q = q.where(contacts.c.status == status)
        return jsonable([dict(r._mapping) for r in conn.execute(q)])


@router.post("/contacts", status_code=201)
def create_contact(body: ContactIn, request: Request):
    with tx(request) as conn:
        _check_org(conn, body.organization_id)
        now = clock.now()
        res = conn.execute(insert(contacts).values(**body.model_dump(), created_at=now, updated_at=now))
        return jsonable(_get(conn, res.inserted_primary_key[0]))


@router.get("/contacts/{contact_id}")
def read_contact(contact_id: int, request: Request):
    with tx(request) as conn:
        contact = _get(conn, contact_id)
        contact["organization"] = (
            {"id": contact["organization_id"], "name": contact["organization_name"]}
            if contact["organization_id"]
            else None
        )
        contact["deals"] = [d for d in deals_service.list_deals(conn) if d["contact_id"] == contact_id]
        return jsonable(contact)


@router.patch("/contacts/{contact_id}")
def update_contact(contact_id: int, body: ContactPatch, request: Request):
    with tx(request) as conn:
        _get(conn, contact_id)
        values = body.model_dump(exclude_unset=True)
        if "name" in values and values["name"] is None:
            raise RuleError("Name is required.")
        if values.get("status", "x") is None:
            values.pop("status")
        _check_org(conn, values.get("organization_id"))
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**values, updated_at=clock.now()))
        return jsonable(_get(conn, contact_id))


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: int, request: Request):
    with tx(request) as conn:
        deletes.delete_contact(conn, contact_id)
