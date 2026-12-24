import pytest
from sqlalchemy import insert, text
from sqlalchemy.exc import IntegrityError

from app.clock import now
from app.db import activities, contacts, create_tables, make_engine, organizations


def test_foreign_keys_are_on(client):
    with client.engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_activity_needs_a_contact_or_a_deal(client):
    with pytest.raises(IntegrityError):
        with client.engine.begin() as conn:
            conn.execute(
                insert(activities).values(type="note", description="x", occurred_at=now(), created_at=now(), updated_at=now())
            )


def test_foreign_key_is_enforced(client):
    with pytest.raises(IntegrityError):
        with client.engine.begin() as conn:
            conn.execute(
                insert(contacts).values(name="X", organization_id=999, status="lead", created_at=now(), updated_at=now())
            )


def test_data_survives_reopening(tmp_path):
    path = tmp_path / "keep.db"
    engine = make_engine(path)
    create_tables(engine)
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept", created_at=now(), updated_at=now()))
    engine.dispose()
    again = make_engine(path)
    create_tables(again)
    with again.connect() as conn:
        assert conn.execute(text("select name from organizations")).scalar() == "Kept"
