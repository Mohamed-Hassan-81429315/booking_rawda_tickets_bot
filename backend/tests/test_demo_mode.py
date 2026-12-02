from datetime import date, timedelta

P = "/api/v1"


def test_meta_reports_demo_mode_for_mock_provider(client):
    r = client.get(f"{P}/meta")
    assert r.status_code == 200 and r.json() == {"provider": "mock", "demo": True}


def test_meta_reports_selected_official_provider_without_claiming_api_connectivity(client, monkeypatch):
    from app.main import settings

    monkeypatch.setattr(settings, "provider", "official")
    r = client.get(f"{P}/meta")
    assert r.status_code == 200 and r.json() == {"provider": "official", "demo": False}


def test_permits_are_marked_with_their_source_and_mock_references(client, auth, active_account):
    d = date.today() + timedelta(days=1)
    slots = client.get(
        f"{P}/slots", params={"account_id": active_account["id"], "date_from": d, "date_to": d}, headers=auth
    ).json()
    slot = next(s for s in slots if s["capacity_left"] >= 1)
    r = client.post(
        f"{P}/permits/book",
        json={"account_id": active_account["id"], "slot_id": slot["id"], "date": slot["date"], "period": slot["period"], "visitors": 1},
        headers=auth,
    )
    assert r.status_code == 201
    assert r.json()["source"] == "mock" and r.json()["reference"].startswith("MOCK-")
    assert client.get(f"{P}/permits", headers=auth).json()[0]["source"] == "mock"
