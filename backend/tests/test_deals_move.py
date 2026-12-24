from conftest import make_deal


def names(client, stage):
    col = next(c for c in client.get("/api/deals/pipeline").json()["columns"] if c["stage"] == stage)
    return [d["name"] for d in col["deals"]], [d["position"] for d in col["deals"]]


def setup_column(client, org, stage="new", n=4):
    return [make_deal(client, org["id"], name=f"D{i}", stage=stage) for i in range(n)]


def move(client, deal, stage, index):
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": index})
    assert r.status_code == 200, r.text
    return r.json()


def test_move_across_columns(client, org):
    d = setup_column(client, org)
    out = move(client, d[1], "qualified", 0)
    assert names(client, "new") == (["D0", "D2", "D3"], [0, 1, 2])
    assert names(client, "qualified") == (["D1"], [0])
    moved = next(x for x in out if x["id"] == d[1]["id"])
    assert moved["stage"] == "qualified" and moved["probability"] == 25


def test_move_within_column_up_and_down(client, org):
    d = setup_column(client, org)
    move(client, d[3], "new", 0)
    assert names(client, "new")[0] == ["D3", "D0", "D1", "D2"]
    move(client, d[3], "new", 3)
    assert names(client, "new")[0] == ["D0", "D1", "D2", "D3"]
    move(client, d[0], "new", 2)
    assert names(client, "new") == (["D1", "D2", "D0", "D3"], [0, 1, 2, 3])


def test_drop_top_middle_bottom_in_other_column(client, org):
    d = setup_column(client, org, "new", 1)
    setup_column(client, org, "proposal", 3)
    move(client, d[0], "proposal", 0)
    assert names(client, "proposal") == (["D0", "D0", "D1", "D2"], [0, 1, 2, 3])
    move(client, d[0], "proposal", 2)
    nm, pos = names(client, "proposal")
    assert nm == ["D0", "D1", "D0", "D2"] and pos == [0, 1, 2, 3]
    move(client, d[0], "proposal", 99)
    nm, pos = names(client, "proposal")
    assert nm == ["D0", "D1", "D2", "D0"] and pos == [0, 1, 2, 3]
    assert names(client, "new") == ([], [])


def test_moving_to_won_and_lost_logs(client, org):
    d = setup_column(client, org, "negotiation", 2)
    move(client, d[0], "won", 0)
    move(client, d[1], "lost", 0)
    a = client.get(f"/api/activities?deal_id={d[0]['id']}").json()
    b = client.get(f"/api/activities?deal_id={d[1]['id']}").json()
    assert a[0]["description"] == "Moved from Negotiation to Won"
    assert b[0]["description"] == "Moved from Negotiation to Lost"


def test_same_column_move_logs_nothing(client, org):
    d = setup_column(client, org)
    move(client, d[0], "new", 2)
    assert client.get(f"/api/activities?deal_id={d[0]['id']}").json() == []


def test_unknown_stage_is_refused(client, org):
    d = setup_column(client, org, n=1)
    r = client.post(f"/api/deals/{d[0]['id']}/move", json={"stage": "nope", "index": 0})
    assert r.status_code == 422
