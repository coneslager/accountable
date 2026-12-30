def test_meta(client):
    data = client.get("/api/meta").json()
    assert [(s["key"], s["probability"]) for s in data["stages"]] == [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ]
    assert [s["key"] for s in data["statuses"]] == ["lead", "qualified", "customer"]
    assert [t["key"] for t in data["activity_types"]] == ["note", "call", "email", "stage_change"]
    assert [t["key"] for t in data["activity_types"] if t["user"]] == ["note", "call", "email"]
    assert data["today"] == "2026-06-15"
