from datetime import date, datetime, timedelta, timezone

import re

import pytest

from app.models import Notification, NusukAccount, Watch
from app.db.session import db_session
from app.services.errors import ProviderError, SessionExpired, SlotUnavailable
from app.services.providers import get_provider
from app.services.providers.base import Slot

P = "/api/v1"
D = date.today() + timedelta(days=3)


@pytest.fixture
def open_slots(monkeypatch):
    """Provider always reports two matching slots."""
    slots = [Slot(f"{D}:morning", D, "morning", 4), Slot(f"{D}:evening", D, "evening", 4)]
    monkeypatch.setattr(get_provider().__class__, "list_slots", lambda self, t, a, b: slots)
    return slots


def _watch(client, auth, acc, auto_book=True, **kw):
    body = {"account_id": acc["id"], "date_from": str(D), "date_to": str(D), "visitors": 2, "auto_book": auto_book, **kw}
    return client.post(f"{P}/watches", json=body, headers=auth).json()


def test_autobook_happens_right_after_creating_the_watch(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account)
    permits = client.get(f"{P}/permits", headers=auth).json()
    assert len(permits) == 1 and permits[0]["has_qr"] and permits[0]["status"] == "confirmed"
    listed = client.get(f"{P}/watches", headers=auth).json()[0]
    assert listed["id"] == w["id"] and listed["permit_id"] == permits[0]["id"] and listed["is_active"] is False


def test_enabling_autobook_later_books_immediately(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account, auto_book=False)
    assert client.get(f"{P}/permits", headers=auth).json() == []
    client.patch(f"{P}/watches/{w['id']}", json={"auto_book": True}, headers=auth)
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 1


def test_check_now_endpoint_books_and_is_idempotent(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account, auto_book=False)
    client.patch(f"{P}/watches/{w['id']}", json={"auto_book": True, "is_active": False}, headers=auth)  # paused: no background run
    assert client.post(f"{P}/watches/{w['id']}/check", headers=auth).status_code == 409  # paused
    client.patch(f"{P}/watches/{w['id']}", json={"is_active": True, "auto_book": False}, headers=auth)
    r = client.post(f"{P}/watches/{w['id']}/check", headers=auth)
    assert r.status_code == 200 and r.json()["permit_id"] is None and r.json()["last_checked_at"]
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 0


def test_existing_permit_stops_reactivated_watch(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account)
    with db_session() as db:
        db.get(Watch, w["id"]).is_active = True
        db.commit()

    r = client.post(f"{P}/watches/{w['id']}/check", headers=auth)

    assert r.status_code == 200 and r.json()["is_active"] is False
    assert r.json()["permit_id"] is not None
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 1


def test_provider_check_error_notifies_once_and_keeps_watch_active(client, auth, active_account, monkeypatch):
    def down(self, token, date_from, date_to):
        raise ProviderError("provider down")

    monkeypatch.setattr(get_provider().__class__, "list_slots", down)
    w = _watch(client, auth, active_account)
    for _ in range(2):
        client.post(f"{P}/watches/{w['id']}/check", headers=auth)

    listed = client.get(f"{P}/watches", headers=auth).json()[0]
    with db_session() as db:
        errors = db.query(Notification).filter_by(kind="error").all()
    assert listed["is_active"] is True and listed["last_error"] == "provider down"
    assert len(errors) == 1 and "تعذّر فحص المواعيد" in errors[0].message


def test_unexpected_check_error_notifies_once(client, auth, active_account, monkeypatch):
    def explode(self, token, date_from, date_to):
        raise RuntimeError("provider crashed")

    monkeypatch.setattr(get_provider().__class__, "list_slots", explode)
    w = _watch(client, auth, active_account, auto_book=False)
    for _ in range(2):
        client.post(f"{P}/watches/{w['id']}/check", headers=auth)

    listed = client.get(f"{P}/watches", headers=auth).json()[0]
    with db_session() as db:
        errors = db.query(Notification).filter_by(kind="error").all()
    assert listed["is_active"] is True and listed["last_error"] == "unexpected_error"
    assert len(errors) == 1 and "خطأ غير متوقع" in errors[0].message


def test_second_slot_is_tried_when_first_is_taken(client, auth, active_account, open_slots, monkeypatch):
    real_book = get_provider().__class__.book

    def flaky(self, token, slot, visitors):
        if slot.period == "morning":
            raise SlotUnavailable()
        return real_book(self, token, slot, visitors)

    monkeypatch.setattr(get_provider().__class__, "book", flaky)
    _watch(client, auth, active_account)
    permits = client.get(f"{P}/permits", headers=auth).json()
    assert len(permits) == 1 and permits[0]["slot_period"] == "evening"


def test_unexpected_error_is_reported_not_swallowed(client, auth, active_account, open_slots, monkeypatch):
    def boom(self, token, slot, visitors):
        raise RuntimeError("provider exploded")

    monkeypatch.setattr(get_provider().__class__, "book", boom)
    _watch(client, auth, active_account)
    w = client.get(f"{P}/watches", headers=auth).json()[0]
    assert w["is_active"] is True and w["last_error"] == "unexpected_error" and w["permit_id"] is None
    with db_session() as db:
        assert db.query(Notification).filter_by(kind="error").count() == 1


def test_check_now_requires_ownership(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account, auto_book=False)
    other = client.post(f"{P}/auth/register", json={"email": "o@x.com", "password": "password123"}).json()
    h2 = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.post(f"{P}/watches/{w['id']}/check", headers=h2).status_code == 404


def test_autobook_with_the_unpatched_mock_provider(client, auth, active_account):
    """Realistic run: a 2-week window always contains open mock slots, so the first check must book one."""
    body = {"account_id": active_account["id"], "date_from": str(date.today() + timedelta(days=1)),
            "date_to": str(date.today() + timedelta(days=14)), "visitors": 1, "auto_book": True}
    assert client.post(f"{P}/watches", json=body, headers=auth).status_code == 201
    permits = client.get(f"{P}/permits", headers=auth).json()
    assert len(permits) == 1 and permits[0]["has_qr"]


def test_session_lost_during_booking_pauses_watch_once(client, auth, active_account, open_slots, monkeypatch):
    def expired(self, token, slot, visitors):
        raise SessionExpired()

    monkeypatch.setattr(get_provider().__class__, "book", expired)
    _watch(client, auth, active_account)
    w = client.get(f"{P}/watches", headers=auth).json()[0]
    assert w["is_active"] is False and w["last_error"] == "session_expired"
    with db_session() as db:
        assert db.query(Notification).filter_by(kind="session_expired").count() == 1
        assert db.query(Notification).filter_by(kind="error").count() == 0


def test_relogin_resumes_watch_paused_by_expired_session(client, auth, active_account, open_slots, sent_mail):
    w = _watch(client, auth, active_account, auto_book=False)
    with db_session() as db:  # the session runs out and the owner turned auto-booking on
        db.get(NusukAccount, active_account["id"]).session_expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.get(Watch, w["id"]).auto_book = True
        db.commit()
    client.post(f"{P}/watches/{w['id']}/check", headers=auth)
    paused = client.get(f"{P}/watches", headers=auth).json()[0]
    assert paused["is_active"] is False and paused["last_error"] == "session_expired"
    assert client.get(f"{P}/permits", headers=auth).json() == []

    assert client.post(f"{P}/accounts/{active_account['id']}/login/start", headers=auth).status_code == 202
    code = re.search(r"\b(\d{6})\b", sent_mail[-1]["body"]).group(1)
    r = client.post(f"{P}/accounts/{active_account['id']}/login/verify", json={"otp": code}, headers=auth)
    assert r.status_code == 200
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 1  # resumed and booked, nothing to re-enable by hand


def test_repeated_provider_error_notifies_once(client, auth, active_account, open_slots, monkeypatch):
    def down(self, token, slot, visitors):
        raise ProviderError("down")

    monkeypatch.setattr(get_provider().__class__, "book", down)
    w = _watch(client, auth, active_account)
    for _ in range(2):
        client.post(f"{P}/watches/{w['id']}/check", headers=auth)
    with db_session() as db:
        assert db.query(Notification).filter_by(kind="error").count() == 1
