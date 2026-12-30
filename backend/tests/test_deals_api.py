from conftest import make_deal, post


def test_crud(client, org):
    deal = make_deal(client, org["id"], name="Big", value_cents=1250000, close_date="2026-08-01")
    assert deal["organization_name"] == "Acme" and deal["expected_cents"] == 125000
    assert client.get(f"/api/deals/{deal['id']}").json()["name"] == "Big"
    r = client.patch(f"/api/deals/{deal['id']}", json={"name": "Bigger", "value_cents": 2000000}).json()
    assert r["name"] == "Bigger" and r["expected_cents"] == 200000
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    assert client.get("/api/deals").json() == []


def test_new_deal_goes_to_bottom_of_stage(client, org):
    a = make_deal(client, org["id"], name="A", stage="proposal")
    b = make_deal(client, org["id"], name="B", stage="proposal")
    assert (a["position"], b["position"]) == (0, 1)
    assert make_deal(client, org["id"], name="C", stage="proposal")["position"] == 2
    assert make_deal(client, org["id"], name="Other")["position"] == 0


def test_organization_is_required(client):
    r = client.post("/api/deals", json={"name": "No org"})
    assert r.status_code == 422 and r.json()["detail"] == "Organization is required."
    r = client.post("/api/deals", json={"name": "Bad org", "organization_id": 999})
    assert r.status_code == 422 and "organization" in r.json()["detail"]


def test_contact_is_optional_and_must_fit_the_organization(client, org):
    assert make_deal(client, org["id"])["contact_id"] is None
    other = post(client, "/organizations", name="Other")
    contact = post(client, "/contacts", name="Pat", organization_id=other["id"])
    r = client.post("/api/deals", json={"name": "X", "organization_id": org["id"], "contact_id": contact["id"]})
    assert r.status_code == 422
    ok = make_deal(client, other["id"], contact_id=contact["id"])
    assert ok["contact_name"] == "Pat"


def test_pipeline_totals(client, org):
    make_deal(client, org["id"], name="N", stage="new", value_cents=100000)
    make_deal(client, org["id"], name="P", stage="proposal", value_cents=200000)
    make_deal(client, org["id"], name="W", stage="won", value_cents=500000)
    make_deal(client, org["id"], name="L", stage="lost", value_cents=70000)
    p = client.get("/api/deals/pipeline").json()
    assert [c["stage"] for c in p["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    by = {c["stage"]: c for c in p["columns"]}
    assert by["new"]["expected_cents"] == 10000 and by["proposal"]["expected_cents"] == 100000
    assert by["won"]["expected_cents"] is None and by["lost"]["expected_cents"] is None
    assert by["won"]["value_cents"] == 500000 and by["won"]["count"] == 1
    assert p["totals"] == {
        "open_value_cents": 300000,
        "expected_cents": 110000,
        "open_count": 2,
        "all_value_cents": 870000,
    }
