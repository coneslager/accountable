from conftest import make_deal, post


def test_crud(client):
    org = post(client, "/organizations", name="  Acme  ", industry="Retail")
    assert org["name"] == "Acme"
    r = client.patch(f"/api/organizations/{org['id']}", json={"website": "acme.example"}).json()
    assert r["website"] == "acme.example" and r["industry"] == "Retail"
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_name_is_required(client):
    for body in ({}, {"name": ""}, {"name": "   "}):
        r = client.post("/api/organizations", json=body)
        assert r.status_code == 422 and r.json()["detail"] == "Name is required."
    org = post(client, "/organizations", name="A")
    assert client.patch(f"/api/organizations/{org['id']}", json={"name": " "}).status_code == 422


def test_list_counts(client):
    a = post(client, "/organizations", name="A")
    post(client, "/organizations", name="B")
    post(client, "/contacts", name="C1", organization_id=a["id"])
    post(client, "/contacts", name="C2", organization_id=a["id"])
    make_deal(client, a["id"], stage="new", value_cents=1000)
    make_deal(client, a["id"], stage="negotiation", value_cents=2000)
    make_deal(client, a["id"], stage="won", value_cents=9000)
    rows = {o["name"]: o for o in client.get("/api/organizations").json()}
    assert (rows["A"]["contact_count"], rows["A"]["open_deal_count"], rows["A"]["open_value_cents"]) == (2, 2, 3000)
    assert (rows["B"]["contact_count"], rows["B"]["open_deal_count"], rows["B"]["open_value_cents"]) == (0, 0, 0)


def test_detail_has_contacts_and_deals(client):
    a = post(client, "/organizations", name="A")
    post(client, "/contacts", name="C1", organization_id=a["id"])
    make_deal(client, a["id"], name="D1")
    d = client.get(f"/api/organizations/{a['id']}").json()
    assert [c["name"] for c in d["contacts"]] == ["C1"]
    assert [x["name"] for x in d["deals"]] == ["D1"]
