from fastapi import APIRouter, Request
from sqlalchemy import func, insert, select, update

from .. import clock
from ..db import contacts, organizations
from ..schemas import OrganizationIn, OrganizationPatch
from ..services import deals as deals_service
from ..services import deletes
from ..services.deals import RuleError
from .common import jsonable, tx

router = APIRouter()


def _get(conn, org_id: int) -> dict:
    row = conn.execute(select(organizations).where(organizations.c.id == org_id)).first()
    if row is None:
        raise RuleError("That organization no longer exists.", 404)
    return dict(row._mapping)


@router.get("/organizations")
def list_organizations(request: Request):
    with tx(request) as conn:
        counts = dict(
            conn.execute(
                select(contacts.c.organization_id, func.count())
                .where(contacts.c.organization_id.is_not(None))
                .group_by(contacts.c.organization_id)
            ).all()
        )
        open_stats = deals_service.open_stats_by_org(conn)
        out = []
        for r in conn.execute(select(organizations).order_by(organizations.c.name)):
            d = dict(r._mapping)
            n, value = open_stats.get(d["id"], (0, 0))
            d.update(contact_count=counts.get(d["id"], 0), open_deal_count=n, open_value_cents=value)
            out.append(d)
        return jsonable(out)


@router.post("/organizations", status_code=201)
def create_organization(body: OrganizationIn, request: Request):
    with tx(request) as conn:
        now = clock.now()
        res = conn.execute(insert(organizations).values(**body.model_dump(), created_at=now, updated_at=now))
        return jsonable(_get(conn, res.inserted_primary_key[0]))


@router.get("/organizations/{org_id}")
def read_organization(org_id: int, request: Request):
    with tx(request) as conn:
        org = _get(conn, org_id)
        org["contacts"] = [
            dict(r._mapping)
            for r in conn.execute(
                select(contacts).where(contacts.c.organization_id == org_id).order_by(contacts.c.name)
            )
        ]
        org["deals"] = [d for d in deals_service.list_deals(conn) if d["organization_id"] == org_id]
        return jsonable(org)


@router.patch("/organizations/{org_id}")
def update_organization(org_id: int, body: OrganizationPatch, request: Request):
    with tx(request) as conn:
        _get(conn, org_id)
        values = body.model_dump(exclude_unset=True)
        if "name" in values and values["name"] is None:
            raise RuleError("Name is required.")
        conn.execute(update(organizations).where(organizations.c.id == org_id).values(**values, updated_at=clock.now()))
        return jsonable(_get(conn, org_id))


@router.delete("/organizations/{org_id}", status_code=204)
def delete_organization(org_id: int, request: Request):
    with tx(request) as conn:
        deletes.delete_organization(conn, org_id)
