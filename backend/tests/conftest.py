import pytest
from fastapi.testclient import TestClient

from app.main import create_app

TODAY = "2026-06-15"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)
    app = create_app(tmp_path / "test.db", seed_if_new=False)
    with TestClient(app, base_url="http://127.0.0.1") as c:
        c.engine = app.state.engine
        yield c


def post(client, path, **body):
    r = client.post(f"/api{path}", json=body)
    assert r.status_code in (200, 201), r.text
    return r.json()


@pytest.fixture
def org(client):
    return post(client, "/organizations", name="Acme")


def make_deal(client, org_id, name="Deal", **kw):
    return post(client, "/deals", name=name, organization_id=org_id, **kw)
