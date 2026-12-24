from conftest import make_deal, post


def test_create_on_contact_and_deal(client, org):
    c = post(client, "/contacts", name="Pat")
    d = make_deal(client, org["id"])
    a = post(client, "/activities", type="call", description="Rang", contact_id=c["id"])
    b = post(client, "/activities", type="note", description="Noted", deal_id=d["id"])
    assert a["contact_name"] == "Pat" and b["deal_name"] == "Deal" and b["organization_name"] == "Acme"
    assert a["done"] is False and a["occurred_at"].endswith("Z")


def test_needs_a_target_and_user_types_only(client):
    r = client.post("/api/activities", json={"type": "note", "description": "x"})
    assert r.status_code == 422 and "contact or a deal" in r.json()["detail"]
    c = post(client, "/contacts", name="Pat")
    r = client.post("/api/activities", json={"type": "stage_change", "description": "x", "contact_id": c["id"]})
    assert r.status_code == 422
    r = client.post("/api/activities", json={"type": "note", "description": "", "contact_id": c["id"]})
    assert r.json()["detail"] == "Description is required."


def test_filters(client, org):
    other = post(client, "/organizations", name="Other")
    c = post(client, "/contacts", name="Pat", organization_id=org["id"])
    d = make_deal(client, org["id"], name="Mine", contact_id=c["id"])
    d2 = make_deal(client, other["id"], name="Theirs")
    post(client, "/activities", type="note", description="on contact", contact_id=c["id"])
    post(client, "/activities", type="note", description="on deal", deal_id=d["id"])
    post(client, "/activities", type="note", description="elsewhere", deal_id=d2["id"])
    desc = lambda q: sorted(a["description"] for a in client.get(f"/api/activities?{q}").json())
    assert desc(f"deal_id={d['id']}") == ["on deal"]
    # a contact's timeline includes activities on deals where they are the main contact (Concern 4)
    assert desc(f"contact_id={c['id']}") == ["on contact", "on deal"]
    assert desc(f"organization_id={org['id']}") == ["on contact", "on deal"]
    assert desc(f"organization_id={other['id']}") == ["elsewhere"]


def test_newest_first(client):
    c = post(client, "/contacts", name="Pat")
    for i, when in enumerate(["2026-06-01T10:00:00Z", "2026-06-03T10:00:00Z", "2026-06-02T10:00:00Z"]):
        post(client, "/activities", type="note", description=str(i), contact_id=c["id"], occurred_at=when)
    assert [a["description"] for a in client.get("/api/activities").json()] == ["1", "2", "0"]


def test_edit_mark_done_and_delete(client):
    c = post(client, "/contacts", name="Pat")
    a = post(client, "/activities", type="call", description="Rang", contact_id=c["id"], follow_up_date="2026-06-20")
    assert a["follow_up_date"] == "2026-06-20"
    r = client.patch(f"/api/activities/{a['id']}", json={"done": True, "description": "Rang twice"}).json()
    assert r["done"] is True and r["description"] == "Rang twice"
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert client.get("/api/activities").json() == []


def test_stage_change_cannot_be_edited_but_can_be_deleted(client, org):
    d = make_deal(client, org["id"])
    client.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"})
    entry = client.get(f"/api/activities?deal_id={d['id']}").json()[0]
    assert client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 409
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 204


def test_follow_up_date_can_be_cleared(client):
    c = post(client, "/contacts", name="Pat")
    a = post(client, "/activities", type="note", description="x", contact_id=c["id"], follow_up_date="2026-06-20")
    r = client.patch(f"/api/activities/{a['id']}", json={"follow_up_date": None}).json()
    assert r["follow_up_date"] is None
