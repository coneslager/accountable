"""Deal rules: stage probabilities, the stage-change rule (R32), positions and the late rule (R34)."""

from datetime import date

from sqlalchemy import delete, func, insert, select, update
from sqlalchemy.engine import Connection

from .. import clock
from ..db import activities, contacts, deals, organizations, reopen_dates

STAGES = [
    {"key": "new", "label": "New", "probability": 10},
    {"key": "qualified", "label": "Qualified", "probability": 25},
    {"key": "proposal", "label": "Proposal", "probability": 50},
    {"key": "negotiation", "label": "Negotiation", "probability": 75},
    {"key": "won", "label": "Won", "probability": 100},
    {"key": "lost", "label": "Lost", "probability": 0},
]
STAGE_KEYS = [s["key"] for s in STAGES]
STAGE_LABELS = {s["key"]: s["label"] for s in STAGES}
STAGE_PROBABILITY = {s["key"]: s["probability"] for s in STAGES}
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")


class RuleError(Exception):
    """A broken business rule, with a message fit to show to the person using the app."""

    def __init__(self, message: str, status_code: int = 422):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    return stage in OPEN_STAGES and close_date is not None and close_date < today


def expected_cents(value_cents: int, probability: int) -> int:
    return (value_cents * probability + 50) // 100


def _deal_query():
    return (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
            reopen_dates.c.deal_id.label("saved_for"),
            reopen_dates.c.close_date.label("saved_close_date"),
        )
        .select_from(
            deals.join(organizations, deals.c.organization_id == organizations.c.id)
            .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
            .outerjoin(reopen_dates, reopen_dates.c.deal_id == deals.c.id)
        )
        .order_by(deals.c.stage, deals.c.position, deals.c.id)
    )


def present(row, today: date | None = None) -> dict:
    today = today or clock.today()
    d = dict(row._mapping)
    # The close date the deal would have if it were reopened now.
    saved_for, saved = d.pop("saved_for"), d.pop("saved_close_date")
    d["reopen_close_date"] = saved if saved_for is not None else d["close_date"]
    d["expected_cents"] = expected_cents(d["value_cents"], d["probability"])
    d["is_late"] = is_late(d["stage"], d["close_date"], today)
    return d


def list_deals(conn: Connection) -> list[dict]:
    today = clock.today()
    return [present(r, today) for r in conn.execute(_deal_query())]


def get_deal(conn: Connection, deal_id: int) -> dict | None:
    row = conn.execute(_deal_query().where(deals.c.id == deal_id)).first()
    return present(row) if row else None


def require_deal(conn: Connection, deal_id: int) -> dict:
    deal = get_deal(conn, deal_id)
    if deal is None:
        raise RuleError("That deal no longer exists.", 404)
    return deal


def column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    q = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude is not None:
        q = q.where(deals.c.id != exclude)
    return [r[0] for r in conn.execute(q)]


def _write_positions(conn: Connection, ids: list[int]) -> None:
    for pos, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=pos))


def renumber(conn: Connection, stage: str) -> None:
    _write_positions(conn, column_ids(conn, stage))


def _closing_values(conn: Connection, current: dict, new_stage: str) -> dict:
    """R66: what a change of stage does to the close date. Closing dates the deal today; reopening undoes that."""
    was_closed = current["stage"] in CLOSED_STAGES
    if new_stage in CLOSED_STAGES:
        if not was_closed:
            conn.execute(delete(reopen_dates).where(reopen_dates.c.deal_id == current["id"]))
            conn.execute(insert(reopen_dates).values(deal_id=current["id"], close_date=current["close_date"]))
        return {"close_date": clock.today()}
    if not was_closed:
        return {}
    conn.execute(delete(reopen_dates).where(reopen_dates.c.deal_id == current["id"]))
    return {"close_date": current["reopen_close_date"]}


def _check_links(conn: Connection, organization_id: int, contact_id: int | None, match: bool = True) -> None:
    if conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first() is None:
        raise RuleError("Choose an organization that exists.")
    if contact_id is not None:
        row = conn.execute(select(contacts.c.organization_id).where(contacts.c.id == contact_id)).first()
        if row is None:
            raise RuleError("Choose a contact that exists.")
        if match and row[0] is not None and row[0] != organization_id:
            raise RuleError("That contact works at a different organization.")


def log_stage_change(conn: Connection, deal_id: int, old: str, new: str) -> None:
    now = clock.now()
    conn.execute(
        insert(activities).values(
            type="stage_change",
            description=f"Moved from {STAGE_LABELS[old]} to {STAGE_LABELS[new]}",
            occurred_at=now,
            deal_id=deal_id,
            done=False,
            created_at=now,
            updated_at=now,
        )
    )


def create_deal(conn: Connection, data: dict) -> dict:
    _check_links(conn, data["organization_id"], data.get("contact_id"))
    stage = data.get("stage") or "new"
    probability = data.get("probability")
    if probability is None:
        probability = STAGE_PROBABILITY[stage]
    now = clock.now()
    close_date = data.get("close_date")
    if close_date is None and stage in CLOSED_STAGES:
        close_date = clock.today()
    position = len(column_ids(conn, stage))
    result = conn.execute(
        insert(deals)
        .values(
            name=data["name"],
            organization_id=data["organization_id"],
            contact_id=data.get("contact_id"),
            stage=stage,
            value_cents=data.get("value_cents") or 0,
            probability=probability,
            close_date=close_date,
            position=position,
            created_at=now,
            updated_at=now,
        )
        .returning(deals.c.id)
    )
    return require_deal(conn, result.scalar_one())


def update_deal(conn: Connection, deal_id: int, patch: dict) -> dict:
    current = require_deal(conn, deal_id)
    organization_id = patch.get("organization_id", current["organization_id"])
    contact_id = patch["contact_id"] if "contact_id" in patch else current["contact_id"]
    # A contact who has since changed organization stays on the deal; only a new pairing is checked.
    new_pairing = (organization_id, contact_id) != (current["organization_id"], current["contact_id"])
    _check_links(conn, organization_id, contact_id, match=new_pairing)

    values = {
        k: v for k, v in patch.items() if k in ("name", "organization_id", "contact_id", "value_cents", "close_date")
    }
    old_stage = current["stage"]
    new_stage = patch.get("stage", old_stage)
    stage_changed = new_stage != old_stage

    if "probability" in patch and patch["probability"] is not None:
        values["probability"] = patch["probability"]
    if stage_changed:
        # R32: a new stage brings its usual probability, unless a figure was sent along with it.
        if patch.get("probability") is None:
            values["probability"] = STAGE_PROBABILITY[new_stage]
        # R66: a close date sent along with the new stage wins over the automatic one.
        automatic = _closing_values(conn, current, new_stage)
        sent = "close_date" in patch and (new_stage not in CLOSED_STAGES or patch["close_date"] is not None)
        if not sent:
            values.update(automatic)
        values["stage"] = new_stage
        values["position"] = len(column_ids(conn, new_stage))
    values["updated_at"] = clock.now()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    if stage_changed:
        renumber(conn, old_stage)
        log_stage_change(conn, deal_id, old_stage, new_stage)
    return require_deal(conn, deal_id)


def move_deal(conn: Connection, deal_id: int, stage: str, index: int) -> list[dict]:
    """Put a deal at `index` in a column. Returns every deal in the affected columns."""
    current = require_deal(conn, deal_id)
    old_stage = current["stage"]
    target = column_ids(conn, stage, exclude=deal_id)
    index = max(0, min(index, len(target)))
    target.insert(index, deal_id)

    values = {"stage": stage, "updated_at": clock.now()}
    if stage != old_stage:
        values["probability"] = STAGE_PROBABILITY[stage]
        values.update(_closing_values(conn, current, stage))
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    _write_positions(conn, target)
    affected = {stage}
    if stage != old_stage:
        renumber(conn, old_stage)
        log_stage_change(conn, deal_id, old_stage, stage)
        affected.add(old_stage)
    today = clock.today()
    return [present(r, today) for r in conn.execute(_deal_query().where(deals.c.stage.in_(affected)))]


def pipeline(conn: Connection) -> dict:
    all_deals = list_deals(conn)
    columns = []
    for s in STAGES:
        cards = [d for d in all_deals if d["stage"] == s["key"]]
        value = sum(d["value_cents"] for d in cards)
        is_open = s["key"] in OPEN_STAGES
        expected = sum(d["expected_cents"] for d in cards) if is_open else None
        columns.append(
            {
                "stage": s["key"],
                "label": s["label"],
                "count": len(cards),
                "value_cents": value,
                "expected_cents": expected,
                "deals": cards,
            }
        )
    open_cards = [d for d in all_deals if d["stage"] in OPEN_STAGES]
    return {
        "columns": columns,
        "totals": {
            "open_value_cents": sum(d["value_cents"] for d in open_cards),
            "expected_cents": sum(d["expected_cents"] for d in open_cards),
            "open_count": len(open_cards),
            "all_value_cents": sum(d["value_cents"] for d in all_deals),
        },
    }


def open_stats_by_org(conn: Connection) -> dict[int, tuple[int, int]]:
    rows = conn.execute(
        select(deals.c.organization_id, func.count(), func.coalesce(func.sum(deals.c.value_cents), 0))
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
    )
    return {r[0]: (r[1], r[2]) for r in rows}
