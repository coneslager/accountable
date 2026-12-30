"""Delete rules and the counts shown in the confirmation (R5). Callers run these inside one transaction."""

from sqlalchemy import delete, func, select, update
from sqlalchemy.engine import Connection

from ..db import activities, contacts, deals, organizations
from . import deals as deals_service
from .deals import RuleError

KINDS = ("organizations", "contacts", "deals")


def _count(conn: Connection, query) -> int:
    return conn.execute(query).scalar_one()


def impact(conn: Connection, kind: str, record_id: int) -> dict:
    if kind == "organizations":
        row = conn.execute(select(organizations.c.name).where(organizations.c.id == record_id)).first()
        if row is None:
            raise RuleError("That organization no longer exists.", 404)
        deal_ids = select(deals.c.id).where(deals.c.organization_id == record_id)
        won = conn.execute(
            select(func.count(), func.coalesce(func.sum(deals.c.value_cents), 0)).where(
                deals.c.organization_id == record_id, deals.c.stage == "won"
            )
        ).one()
        return {
            "kind": "organization",
            "name": row[0],
            "deals": _count(conn, select(func.count()).select_from(deals).where(deals.c.organization_id == record_id)),
            "activities": _count(
                conn, select(func.count()).select_from(activities).where(activities.c.deal_id.in_(deal_ids))
            ),
            "contacts_unlinked": _count(
                conn, select(func.count()).select_from(contacts).where(contacts.c.organization_id == record_id)
            ),
            "won_deals": won[0],
            "won_value_cents": won[1],
        }
    if kind == "contacts":
        row = conn.execute(select(contacts.c.name).where(contacts.c.id == record_id)).first()
        if row is None:
            raise RuleError("That contact no longer exists.", 404)
        return {
            "kind": "contact",
            "name": row[0],
            "activities": _count(
                conn, select(func.count()).select_from(activities).where(activities.c.contact_id == record_id)
            ),
            "deals_unlinked": _count(
                conn, select(func.count()).select_from(deals).where(deals.c.contact_id == record_id)
            ),
        }
    if kind == "deals":
        row = conn.execute(select(deals.c.name).where(deals.c.id == record_id)).first()
        if row is None:
            raise RuleError("That deal no longer exists.", 404)
        return {
            "kind": "deal",
            "name": row[0],
            "activities": _count(
                conn, select(func.count()).select_from(activities).where(activities.c.deal_id == record_id)
            ),
        }
    raise RuleError("Unknown kind of record.", 404)


def delete_organization(conn: Connection, org_id: int) -> None:
    impact(conn, "organizations", org_id)
    stages = {r[0] for r in conn.execute(select(deals.c.stage).where(deals.c.organization_id == org_id))}
    deal_ids = select(deals.c.id).where(deals.c.organization_id == org_id)
    conn.execute(delete(activities).where(activities.c.deal_id.in_(deal_ids)))
    conn.execute(delete(deals).where(deals.c.organization_id == org_id))
    conn.execute(update(contacts).where(contacts.c.organization_id == org_id).values(organization_id=None))
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
    for stage in stages:
        deals_service.renumber(conn, stage)


def delete_contact(conn: Connection, contact_id: int) -> None:
    impact(conn, "contacts", contact_id)
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
    conn.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def delete_deal(conn: Connection, deal_id: int) -> None:
    deal = deals_service.require_deal(conn, deal_id)
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    deals_service.renumber(conn, deal["stage"])
