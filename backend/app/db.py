"""Engine, table definitions and first-start setup (SQLAlchemy Core)."""

import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
)
from sqlalchemy.engine import Engine

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = ROOT / "backend" / "data" / "accountable.db"

STAGE_KEYS = ("new", "qualified", "proposal", "negotiation", "won", "lost")
STATUS_KEYS = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email", "stage_change")

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", Integer, ForeignKey("organizations.id")),
    Column("status", String, nullable=False, server_default="lead"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint("status in ('lead','qualified','customer')", name="contacts_status_valid"),
    Index("ix_contacts_organization_id", "organization_id"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id")),
    Column("stage", String, nullable=False, server_default="new"),
    Column("value_cents", Integer, nullable=False, server_default="0"),
    Column("probability", Integer, nullable=False, server_default="10"),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, server_default="0"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint("stage in ('new','qualified','proposal','negotiation','won','lost')", name="deals_stage_valid"),
    CheckConstraint("probability between 0 and 100", name="deals_probability_valid"),
    CheckConstraint("value_cents >= 0", name="deals_value_valid"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_organization_id", "organization_id"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("description", Text, nullable=False, server_default=""),
    Column("occurred_at", DateTime, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id")),
    Column("deal_id", Integer, ForeignKey("deals.id")),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default="0"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint("type in ('note','call','email','stage_change')", name="activities_type_valid"),
    CheckConstraint("contact_id is not null or deal_id is not null", name="activities_has_target"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_follow_up_date", "follow_up_date"),
)

# The close date a deal had before it was Won or Lost, so reopening it can put that date back.
# A table of its own, so `create_all` adds it to a database that already exists.
reopen_dates = Table(
    "reopen_dates",
    metadata,
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), primary_key=True),
    Column("close_date", Date),
)


def database_path() -> Path:
    # A relative path is read from the repo root, so `dev` and `seed` open the same file.
    return ROOT / (os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB_PATH)


def make_engine(path: Path | str | None = None) -> Engine:
    db_path = Path(path) if path else database_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{db_path}")

    @event.listens_for(engine, "connect")
    def _foreign_keys_on(dbapi_connection, _record):
        # The one line of raw SQL: SQLite leaves foreign keys off unless asked, on every connection.
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def create_tables(engine: Engine) -> None:
    metadata.create_all(engine)


def drop_tables(engine: Engine) -> None:
    metadata.drop_all(engine)
