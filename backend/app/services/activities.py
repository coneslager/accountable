"""Activity queries shared by the activities routes and the dashboard."""
from datetime import date, timedelta

from sqlalchemy import func, or_, select
from sqlalchemy.engine import Connection

from ..db import activities, contacts, deals, organizations

def base_query():
    """Activities with the names of what they are linked to (organization comes from the deal, else the contact)."""
    return (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
            organizations.c.name.label("organization_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id)
            .outerjoin(deals, activities.c.deal_id == deals.c.id)
            .outerjoin(
                organizations,
                organizations.c.id == func.coalesce(deals.c.organization_id, contacts.c.organization_id),
            )
        )
    )


def list_activities(
    conn: Connection,
    contact_id: int | None = None,
    deal_id: int | None = None,
    organization_id: int | None = None,
    limit: int | None = None,
) -> list[dict]:
    q = base_query()
    if contact_id is not None:
        # Concern 4: the contact's own activities, plus those on deals where they are the main contact.
        q = q.where(
            or_(
                activities.c.contact_id == contact_id,
                activities.c.deal_id.in_(select(deals.c.id).where(deals.c.contact_id == contact_id)),
            )
        )
    if deal_id is not None:
        q = q.where(activities.c.deal_id == deal_id)
    if organization_id is not None:
        q = q.where(
            or_(
                activities.c.deal_id.in_(select(deals.c.id).where(deals.c.organization_id == organization_id)),
                activities.c.contact_id.in_(select(contacts.c.id).where(contacts.c.organization_id == organization_id)),
            )
        )
    q = q.order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    if limit:
        q = q.limit(limit)
    return [dict(r._mapping) for r in conn.execute(q)]


def get_activity(conn: Connection, activity_id: int) -> dict | None:
    row = conn.execute(base_query().where(activities.c.id == activity_id)).first()
    return dict(row._mapping) if row else None


def follow_ups(conn: Connection, today: date, horizon_days: int = 14) -> list[dict]:
    last = today + timedelta(days=horizon_days)
    q = (
        base_query()
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.type != "stage_change",
            activities.c.follow_up_date <= last,
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    out = []
    for r in conn.execute(q):
        d = dict(r._mapping)
        d["overdue"] = d["follow_up_date"] < today
        out.append(d)
    return out

