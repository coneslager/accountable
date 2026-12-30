from conftest import make_deal, post


def build(client):
    org = post(client, "/organizations", name="A")
    o = org["id"]
    make_deal(client, o, name="Won Jun 1", stage="won", value_cents=1000000, close_date="2026-06-05")
    make_deal(client, o, name="Won Jun 2", stage="won", value_cents=500000, close_date="2026-06-10")
    make_deal(client, o, name="Won May", stage="won", value_cents=2000000, close_date="2026-05-20")
    make_deal(client, o, name="Won first month", stage="won", value_cents=400000, close_date="2025-07-01")
    make_deal(client, o, name="Won too old", stage="won", value_cents=600000, close_date="2025-05-10")
    make_deal(client, o, name="Lost May", stage="lost", value_cents=300000, close_date="2026-05-02")
    make_deal(client, o, name="Lost Jun", stage="lost", value_cents=100000, close_date="2026-06-01")
    make_deal(client, o, name="Open new", stage="new", value_cents=1000000)
    make_deal(client, o, name="Open nego", stage="negotiation", value_cents=2000000)
    make_deal(client, o, name="Open qual", stage="qualified", value_cents=500000, probability=40)
    return org


def test_figures(client):
    build(client)
    d = client.get("/api/dashboard").json()
    assert d["today"] == "2026-06-15"
    k = d["kpis"]
    assert (k["revenue_won_cents"], k["revenue_won_last_cents"]) == (1500000, 2000000)
    assert (k["deals_won"], k["deals_won_last"]) == (2, 1)
    assert (k["open_value_cents"], k["open_count"]) == (3500000, 3)
    # 10% of 1,000,000 + 75% of 2,000,000 + 40% of 500,000
    assert k["expected_cents"] == 100000 + 1500000 + 200000


def test_monthly_series(client):
    build(client)
    months = client.get("/api/dashboard").json()["months"]
    assert len(months) == 12 and months[0]["month"] == "2025-07" and months[-1]["month"] == "2026-06"
    by = {m["month"]: m for m in months}
    assert by["2026-06"] == {"month": "2026-06", "revenue_cents": 1500000, "won": 2, "lost": 1}
    assert by["2026-05"] == {"month": "2026-05", "revenue_cents": 2000000, "won": 1, "lost": 1}
    assert by["2025-07"]["revenue_cents"] == 400000
    assert sum(m["revenue_cents"] for m in months) == 1500000 + 2000000 + 400000  # the 2025-05 deal is outside


def test_funnel(client):
    build(client)
    f = {x["stage"]: x for x in client.get("/api/dashboard").json()["funnel"]}
    assert list(f) == ["new", "qualified", "proposal", "negotiation", "won"]
    assert (f["new"]["value_cents"], f["new"]["count"]) == (8000000, 8)
    assert (f["qualified"]["value_cents"], f["qualified"]["count"]) == (7000000, 7)
    assert (f["proposal"]["value_cents"], f["proposal"]["count"]) == (6500000, 6)
    assert (f["negotiation"]["value_cents"], f["negotiation"]["count"]) == (6500000, 6)
    assert (f["won"]["value_cents"], f["won"]["count"]) == (4500000, 5)
    assert f["new"]["share"] == 1 and f["won"]["share"] == 4500000 / 8000000


def test_follow_ups(client):
    c = post(client, "/contacts", name="Pat")
    mk = lambda text, due, **kw: post(
        client, "/activities", type="call", description=text, contact_id=c["id"], follow_up_date=due, **kw
    )
    mk("overdue", "2026-06-10")
    mk("today", "2026-06-15")
    mk("edge", "2026-06-29")
    mk("too far", "2026-06-30")
    mk("done", "2026-06-11", done=True)
    post(client, "/activities", type="note", description="no follow-up", contact_id=c["id"])
    d = client.get("/api/dashboard").json()
    assert [(f["description"], f["overdue"]) for f in d["follow_ups"]] == [
        ("overdue", True),
        ("today", False),
        ("edge", False),
    ]
    assert d["overdue_count"] == 1
    assert d["follow_ups"][0]["contact_name"] == "Pat"
    # marking one done takes it off the list
    client.patch(f"/api/activities/{d['follow_ups'][0]['id']}", json={"done": True})
    assert [f["description"] for f in client.get("/api/dashboard").json()["follow_ups"]] == ["today", "edge"]


def test_recent_activity_is_latest_ten_and_includes_stage_changes(client, org):
    deal = make_deal(client, org["id"])
    for i in range(11):
        post(
            client,
            "/activities",
            type="note",
            description=f"n{i}",
            deal_id=deal["id"],
            occurred_at=f"2026-06-{i + 1:02d}T08:00:00Z",
        )
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})  # logged at "now" (15 June noon)
    recent = client.get("/api/dashboard").json()["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["type"] == "stage_change"
    assert [a["description"] for a in recent[1:4]] == ["n10", "n9", "n8"]


def test_figures_change_when_a_deal_is_won(client, org):
    deal = make_deal(client, org["id"], value_cents=700000, close_date="2026-06-12")
    assert client.get("/api/dashboard").json()["kpis"]["revenue_won_cents"] == 0
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    k = client.get("/api/dashboard").json()["kpis"]
    assert k["revenue_won_cents"] == 700000 and k["open_count"] == 0
