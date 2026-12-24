from datetime import date

from app.services.deals import is_late
from conftest import make_deal, post

TODAY = date(2026, 6, 15)


def test_stage_change_sets_probability_and_logs(client, org):
    deal = make_deal(client, org["id"])
    assert deal["probability"] == 10
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert r["stage"] == "proposal" and r["probability"] == 50
    acts = client.get(f"/api/activities?deal_id={deal['id']}").json()
    assert [(a["type"], a["description"]) for a in acts] == [("stage_change", "Moved from New to Proposal")]


def test_hand_set_probability_stays_until_stage_changes(client, org):
    deal = make_deal(client, org["id"], probability=33)
    r = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"}).json()
    assert r["probability"] == 33
    r = client.patch(f"/api/deals/{deal['id']}", json={"probability": 40}).json()
    assert r["probability"] == 40
    assert client.get(f"/api/activities?deal_id={deal['id']}").json() == []
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}).json()
    assert r["probability"] == 25


def test_won_and_lost_probabilities(client, org):
    deal = make_deal(client, org["id"])
    assert client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()["probability"] == 100
    assert client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"}).json()["probability"] == 0
    texts = [a["description"] for a in client.get(f"/api/activities?deal_id={deal['id']}").json()]
    assert "Moved from Won to Lost" in texts and "Moved from New to Won" in texts


def test_late_rule():
    past, future = date(2026, 6, 14), date(2026, 6, 16)
    assert is_late("new", past, TODAY)
    assert is_late("negotiation", past, TODAY)
    assert not is_late("won", past, TODAY)
    assert not is_late("lost", past, TODAY)
    assert not is_late("new", future, TODAY)
    assert not is_late("new", TODAY, TODAY)
    assert not is_late("new", None, TODAY)


def test_late_flag_in_api(client, org):
    late = make_deal(client, org["id"], close_date="2026-06-01")
    ok = make_deal(client, org["id"], close_date="2026-07-01")
    assert client.get(f"/api/deals/{late['id']}").json()["is_late"] is True
    assert client.get(f"/api/deals/{ok['id']}").json()["is_late"] is False
