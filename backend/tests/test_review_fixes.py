import pytest

from app.db import ROOT, database_path
from app.seed import seed
from conftest import TODAY, make_deal, post


def test_deal_stays_editable_after_its_contact_changes_organization(client, org):
    other = post(client, "/organizations", name="Bolt")
    ann = post(client, "/contacts", name="Ann", organization_id=org["id"])
    deal = make_deal(client, org["id"], contact_id=ann["id"])
    client.patch(f"/api/contacts/{ann['id']}", json={"organization_id": other["id"]})
    r = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "contact_id": ann["id"]})
    assert r.status_code == 200 and r.json()["contact_id"] == ann["id"]
    # A new pairing across organizations is still refused.
    fresh = make_deal(client, org["id"])
    assert client.patch(f"/api/deals/{fresh['id']}", json={"contact_id": ann["id"]}).status_code == 422


def test_closing_a_deal_dates_it_today(client, org):
    moved = make_deal(client, org["id"], close_date="2026-09-01")
    client.post(f"/api/deals/{moved['id']}/move", json={"stage": "won", "index": 0})
    assert client.get(f"/api/deals/{moved['id']}").json()["close_date"] == TODAY
    edited = make_deal(client, org["id"], close_date="2026-09-01")
    assert client.patch(f"/api/deals/{edited['id']}", json={"stage": "lost"}).json()["close_date"] == TODAY
    chosen = make_deal(client, org["id"])
    r = client.patch(f"/api/deals/{chosen['id']}", json={"stage": "won", "close_date": "2026-06-10"})
    assert r.json()["close_date"] == "2026-06-10"
    assert make_deal(client, org["id"], stage="won")["close_date"] == TODAY


def test_probability_sent_with_a_new_stage_is_kept(client, org):
    deal = make_deal(client, org["id"], stage="qualified")
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 25})
    assert r.json()["probability"] == 25


def test_other_host_names_are_refused(client):
    assert client.get("/api/contacts", headers={"host": "attacker.example"}).status_code == 400
    assert client.get("/api/contacts", headers={"host": "localhost:5173"}).status_code == 200


def test_relative_database_path_is_read_from_the_repo_root(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", "some/file.db")
    assert database_path() == ROOT / "some" / "file.db"


def test_reopening_a_deal_puts_its_close_date_back(client, org):
    deal = make_deal(client, org["id"], stage="proposal", close_date="2026-09-30")
    url = f"/api/deals/{deal['id']}"
    for stage in ("won", "lost", "proposal"):
        client.post(f"{url}/move", json={"stage": stage, "index": 0})
    assert client.get(url).json()["close_date"] == "2026-09-30"
    client.patch(url, json={"stage": "won"})
    assert client.get(url).json()["reopen_close_date"] == "2026-09-30"
    assert client.patch(url, json={"stage": "new"}).json()["close_date"] == "2026-09-30"
    # A date sent with the reopening wins, and a deal that had no date gets none back.
    client.patch(url, json={"stage": "won"})
    assert client.patch(url, json={"stage": "new", "close_date": "2026-10-05"}).json()["close_date"] == "2026-10-05"
    undated = make_deal(client, org["id"])
    client.patch(f"/api/deals/{undated['id']}", json={"stage": "won"})
    assert client.patch(f"/api/deals/{undated['id']}", json={"stage": "new"}).json()["close_date"] is None
    # A closed deal with a saved date can still be deleted.
    client.patch(url, json={"stage": "won"})
    assert client.delete(url).status_code == 204


@pytest.mark.parametrize("day", ["2026-06-01", "2026-06-03", "2026-06-09"])
def test_sample_data_is_never_dated_after_now(client, monkeypatch, day):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", day)
    with client.engine.begin() as conn:
        seed(conn)
    assert max(a["occurred_at"] for a in client.get("/api/activities").json()) <= f"{day}T12:00:00Z"
