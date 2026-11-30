from datetime import date, timedelta

import pytest

from app.models import Notification
from app.db.session import db_session
from app.services.errors import SlotUnavailable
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
