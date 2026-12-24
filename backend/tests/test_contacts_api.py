from conftest import make_deal, post


def test_crud_and_optional_organization(client):
    c = post(client, "/contacts", name="Freelancer")
    assert c["organization_id"] is None and c["status"] == "lead"
    r = client.patch(f"/api/contacts/{c['id']}", json={"status": "customer", "job_title": "Designer"}).json()
    assert r["status"] == "customer" and r["job_title"] == "Designer"
    assert client.delete(f"/api/contacts/{c['id']}").status_code == 204
    assert client.get(f"/api/contacts/{c['id']}").status_code == 404


def test_name_required_and_org_must_exist(client):
    r = client.post("/api/contacts", json={"name": ""})
    assert r.status_code == 422 and r.json()["detail"] == "Name is required."
    assert client.post("/api/contacts", json={"name": "X", "organization_id": 5}).status_code == 422
    assert client.post("/api/contacts", json={"name": "X", "status": "boss"}).status_code == 422


def test_status_filter(client, org):
    post(client, "/contacts", name="L", status="lead")
    post(client, "/contacts", name="Q", status="qualified", organization_id=org["id"])
    post(client, "/contacts", name="C", status="customer")
    assert len(client.get("/api/contacts").json()) == 3
    assert [c["name"] for c in client.get("/api/contacts?status=qualified").json()] == ["Q"]
    assert client.get("/api/contacts?status=qualified").json()[0]["organization_name"] == "Acme"


def test_detail_has_organization_and_deals(client, org):
    c = post(client, "/contacts", name="Pat", organization_id=org["id"])
    make_deal(client, org["id"], name="Theirs", contact_id=c["id"])
    make_deal(client, org["id"], name="Not theirs")
    d = client.get(f"/api/contacts/{c['id']}").json()
    assert d["organization"] == {"id": org["id"], "name": "Acme"}
    assert [x["name"] for x in d["deals"]] == ["Theirs"]
    assert client.get(f"/api/contacts/{post(client, '/contacts', name='Solo')['id']}").json()["organization"] is None
