from datetime import date, timedelta

P = "/api/v1"


def test_meta_reports_demo_mode_for_mock_provider(client):
    r = client.get(f"{P}/meta")
    assert r.status_code == 200 and r.json() == {"provider": "mock", "demo": True}


def test_mock_slot_capacities_change_over_time(monkeypatch):
    from app.services.providers import mock

    provider = mock.MockProvider()
    d = date.today() + timedelta(days=1)
    monkeypatch.setattr(mock.time, "time", lambda: 0)
    first = provider.list_slots("mock-token-test", d, d)
    monkeypatch.setattr(mock.time, "time", lambda: 5)
    second = provider.list_slots("mock-token-test", d, d)

    assert [slot.capacity_left for slot in first] != [slot.capacity_left for slot in second]


def test_permits_are_marked_with_their_source_and_mock_references(client, auth, active_account):
    d = date.today() + timedelta(days=1)
    r = client.post(
        f"{P}/permits/book",
        json={"account_id": active_account["id"], "slot_id": f"{d}:morning", "date": str(d), "period": "morning", "visitors": 1},
        headers=auth,
    )
    assert r.status_code == 201
    assert r.json()["source"] == "mock" and r.json()["reference"].startswith("MOCK-")
    assert client.get(f"{P}/permits", headers=auth).json()[0]["source"] == "mock"
