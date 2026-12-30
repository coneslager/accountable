from datetime import date, timedelta

from app.db import activities, contacts, create_tables, deals, make_engine, organizations
from app.seed import reset, seed
from sqlalchemy import func, select, update


def fresh(tmp_path, today):
    engine = make_engine(tmp_path / "seed.db")
    create_tables(engine)
    with engine.begin() as conn:
        seed(conn, today)
    return engine


def count(conn, table, *where):
    return conn.execute(select(func.count()).select_from(table).where(*where)).scalar()


def test_counts_and_spread(tmp_path):
    today = date(2026, 6, 15)
    engine = fresh(tmp_path, today)
    with engine.connect() as c:
        assert count(c, organizations) == 12
        assert len({r[0] for r in c.execute(select(organizations.c.industry))}) >= 6
        assert 28 <= count(c, contacts) <= 32
        by_status = dict(c.execute(select(contacts.c.status, func.count()).group_by(contacts.c.status)).all())
        assert by_status == {"lead": 10, "qualified": 8, "customer": 12}
        assert 2 <= count(c, contacts, contacts.c.organization_id.is_(None)) <= 3
        assert 33 <= count(c, deals) <= 37
        stages = dict(c.execute(select(deals.c.stage, func.count()).group_by(deals.c.stage)).all())
        assert stages["won"] == 8 and stages["lost"] == 4
        assert {"new", "qualified", "proposal", "negotiation"} <= set(stages)
        values = [r[0] for r in c.execute(select(deals.c.value_cents))]
        assert min(values) >= 200000 and max(values) <= 12000000
        assert 55 <= count(c, activities) <= 65
        types = {r[0] for r in c.execute(select(activities.c.type))}
        assert types == {"note", "call", "email", "stage_change"}


def test_probabilities_match_stage_except_a_couple(tmp_path):
    engine = fresh(tmp_path, date(2026, 6, 15))
    usual = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}
    with engine.connect() as c:
        odd = [r for r in c.execute(select(deals.c.stage, deals.c.probability)) if usual[r[0]] != r[1]]
    assert 1 <= len(odd) <= 2


def test_dates_are_relative_to_the_day(tmp_path):
    for today in (date(2026, 6, 15), date(2027, 1, 3), date(2026, 3, 1)):
        engine = fresh(tmp_path / today.isoformat(), today)
        with engine.connect() as c:
            late = count(
                c, deals, deals.c.stage.in_(["new", "qualified", "proposal", "negotiation"]), deals.c.close_date < today
            )
            assert 3 <= late <= 4
            future = count(
                c, deals, deals.c.stage.in_(["new", "qualified", "proposal", "negotiation"]), deals.c.close_date > today
            )
            assert future >= 15
            latest = c.execute(
                select(func.max(deals.c.close_date)).where(
                    deals.c.stage.in_(["new", "qualified", "proposal", "negotiation"])
                )
            ).scalar()
            assert latest <= today + timedelta(days=90)
            closed = c.execute(select(deals.c.close_date).where(deals.c.stage.in_(["won", "lost"]))).scalars().all()
            assert all(d <= today for d in closed)
            assert min(closed) > today - timedelta(days=200)
            overdue = count(c, activities, activities.c.follow_up_date < today, activities.c.done.is_(False))
            upcoming = count(
                c,
                activities,
                activities.c.follow_up_date >= today,
                activities.c.follow_up_date <= today + timedelta(days=14),
                activities.c.done.is_(False),
            )
            done = count(c, activities, activities.c.done.is_(True), activities.c.follow_up_date.is_not(None))
            assert (overdue, upcoming) == (3, 5) and done >= 1
            assert count(c, deals, deals.c.stage == "won", deals.c.close_date >= today.replace(day=1)) >= 1


def test_reset_replaces_edited_data(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-06-15")
    engine = fresh(tmp_path, date(2026, 6, 15))
    with engine.begin() as c:
        c.execute(update(organizations).values(name="Edited"))
        c.execute(activities.delete())
        c.execute(deals.delete())
    reset(engine)
    with engine.connect() as c:
        assert count(c, organizations, organizations.c.name == "Edited") == 0
        assert count(c, organizations) == 12 and count(c, deals) == 35
