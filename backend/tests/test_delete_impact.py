import pytest
from conftest import make_deal, post
from fastapi.testclient import TestClient


@pytest.fixture
def world(client):
    org = post(client, "/organizations", name="Acme")
    c1 = post(client, "/contacts", name="C1", organization_id=org["id"])
    c2 = post(client, "/contacts", name="C2", organization_id=org["id"])
    won = make_deal(client, org["id"], name="Won", stage="won", value_cents=500000, contact_id=c1["id"])
    d2 = make_deal(client, org["id"], name="D2", stage="new", contact_id=c1["id"])
    d3 = make_deal(client, org["id"], name="D3", stage="new")
    for deal in (won, won, d2):
        post(client, "/activities", type="note", description="on deal", deal_id=deal["id"])
    post(client, "/activities", type="note", description="own 1", contact_id=c1["id"])
    post(client, "/activities", type="call", description="own 2", contact_id=c1["id"])
    return {"org": org, "c1": c1, "c2": c2, "won": won, "d2": d2, "d3": d3}


def impact(client, kind, record_id):
    r = client.get(f"/api/{kind}/{record_id}/delete-impact")
    assert r.status_code == 200, r.text
    return r.json()


def test_organization(client, world):
    org_id = world["org"]["id"]
    i = impact(client, "organizations", org_id)
    assert i["name"] == "Acme"
    assert (i["deals"], i["activities"], i["contacts_unlinked"]) == (3, 3, 2)
    assert (i["won_deals"], i["won_value_cents"]) == (1, 500000)
    assert client.delete(f"/api/organizations/{org_id}").status_code == 204
    assert client.get("/api/deals").json() == []
    contacts = client.get("/api/contacts").json()
    assert sorted(c["name"] for c in contacts) == ["C1", "C2"]
    assert all(c["organization_id"] is None for c in contacts)
    # the contact's own activities are kept, the deals' are gone
    assert sorted(a["description"] for a in client.get("/api/activities").json()) == ["own 1", "own 2"]


def test_contact(client, world):
    c1 = world["c1"]["id"]
    i = impact(client, "contacts", c1)
    assert (i["activities"], i["deals_unlinked"]) == (2, 2)
    assert client.delete(f"/api/contacts/{c1}").status_code == 204
    deals = {d["name"]: d for d in client.get("/api/deals").json()}
    assert len(deals) == 3 and all(d["contact_id"] is None for d in deals.values())
    assert [a["description"] for a in client.get("/api/activities").json()].count("on deal") == 3
    assert not any(a["description"].startswith("own") for a in client.get("/api/activities").json())


def test_deal(client, world):
    won = world["won"]["id"]
    assert impact(client, "deals", won)["activities"] == 2
    assert client.delete(f"/api/deals/{won}").status_code == 204
    assert len(client.get("/api/contacts").json()) == 2
    assert client.get(f"/api/organizations/{world['org']['id']}").status_code == 200
    descs = [a["description"] for a in client.get("/api/activities").json()]
    assert descs.count("on deal") == 1 and len(descs) == 3


def test_activity_delete_touches_nothing_else(client, world):
    a = client.get("/api/activities").json()[0]
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert len(client.get("/api/deals").json()) == 3 and len(client.get("/api/contacts").json()) == 2


def test_unknown_records(client):
    assert client.get("/api/organizations/99/delete-impact").status_code == 404
    assert client.get("/api/widgets/1/delete-impact").status_code == 404
    assert client.delete("/api/deals/99").status_code == 404


def test_a_failure_leaves_nothing_half_deleted(client, world, monkeypatch):
    from app.services import deals as deals_service

    def boom(*_a, **_k):
        raise RuntimeError("disk on fire")

    monkeypatch.setattr(deals_service, "renumber", boom)
    safe = TestClient(client.app, base_url="http://127.0.0.1", raise_server_exceptions=False)
    assert safe.delete(f"/api/organizations/{world['org']['id']}").status_code == 500
    assert len(client.get("/api/deals").json()) == 3
    assert len(client.get("/api/organizations").json()) == 1
    assert all(c["organization_id"] == world["org"]["id"] for c in client.get("/api/contacts").json())
    assert len(client.get("/api/activities").json()) == 5
