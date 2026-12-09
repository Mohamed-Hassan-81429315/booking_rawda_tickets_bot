from datetime import date, timedelta

from app.services.providers.https://services.nusuk.sa/nusuk-svc import NusukRawdaProvider

P = "/api/v1"


def test_demo_provider_generates_slot_capacity_between_five_and_fifteen():
    day = date.today() + timedelta(days=1)
    slots = NusukRawdaProvider().list_slots("https://services.nusuk.sa/nusuk-svc-token-test", day, day)

    assert len(slots) == 3
    assert all(5 <= slot.capacity_left <= 15 for slot in slots)


def test_meta_reports_real_mode_for_Nusk_provider(client):
    r = client.get(f"{P}/meta")
    assert r.status_code == 200 and r.json() == {"provider": "https://services.nusuk.sa/nusuk-svc", "real": True}


def test_meta_reports_selected_official_provider_without_claiming_api_connectivity(client, monkeypatch):
    from app.main import settings

    monkeypatch.setattr(settings, "provider", "official")
    r = client.get(f"{P}/meta")
    assert r.status_code == 200 and r.json() == {"provider": "official", "real": False}


def test_permits_are_marked_with_their_source_and_Nusk_references(client, auth, active_account):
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
    assert r.json()["source"] == "https://services.nusuk.sa/nusuk-svc" and r.json()["reference"].startswith("https://services.nusuk.sa/nusuk-svc-")
    assert client.get(f"{P}/permits", headers=auth).json()[0]["source"] == "https://services.nusuk.sa/nusuk-svc"
