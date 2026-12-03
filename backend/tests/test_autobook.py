from datetime import date, datetime, timedelta, timezone

import re

import pytest

from app.models import Notification, NusukAccount, SlotInventory, Watch
from app.db.session import db_session
from app.services.errors import ProviderError, SessionExpired, SlotUnavailable
from app.services.otp_store import MemoryOtpStore
from app.services.providers import get_provider
from app.services.providers.base import Slot

P = "/api/v1"
D = date.today() + timedelta(days=3)


def test_expired_lock_owner_cannot_unlock_new_owner(monkeypatch):
    from app.services import otp_store

    now = [100.0]
    monkeypatch.setattr(otp_store.time, "time", lambda: now[0])
    store = MemoryOtpStore()
    old_owner = store.try_lock("watch:1", 2)
    assert old_owner is not None

    now[0] += 3
    new_owner = store.try_lock("watch:1", 2)
    assert new_owner is not None and new_owner != old_owner

    assert store.unlock("watch:1", old_owner) is False
    assert store.try_lock("watch:1", 2) is None
    assert store.unlock("watch:1", new_owner) is True
    assert store.try_lock("watch:1", 2) is not None


def test_watch_lock_lease_can_be_renewed(monkeypatch):
    from app.services import otp_store

    now = [100.0]
    monkeypatch.setattr(otp_store.time, "time", lambda: now[0])
    store = MemoryOtpStore()
    token = store.try_lock("watch:1", 2)
    assert token is not None

    now[0] += 1
    assert store.renew_lock("watch:1", token, 2) is True
    now[0] += 1.5
    assert store.try_lock("watch:1", 2) is None


@pytest.fixture
def open_slots(monkeypatch):
    """Provider always reports two matching slots."""
    slots = [Slot(f"{D}:morning", D, "morning", 4), Slot(f"{D}:evening", D, "evening", 4)]
    monkeypatch.setattr(get_provider().__class__, "list_slots", lambda self, t, a, b: slots)
    return slots


def _watch(client, auth, acc, auto_book=True, **kw):
    body = {"account_id": acc["id"], "date_from": str(D), "date_to": str(D), "visitors": 2, "auto_book": auto_book, **kw}
    return client.post(f"{P}/watches", json=body, headers=auth).json()


@pytest.fixture(autouse=True)
def fast_autobook_interval(monkeypatch):
    from app.services import watch_service

    monkeypatch.setattr(watch_service, "_AUTOBOOK_INTERVAL_SECONDS", 0)


def test_autobook_happens_right_after_creating_the_watch(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account)
    permits = client.get(f"{P}/permits", headers=auth).json()
    assert len(permits) == 2 and all(p["has_qr"] and p["status"] == "confirmed" for p in permits)
    assert {p["slot_period"] for p in permits} == {"morning", "evening"}
    listed = client.get(f"{P}/watches", headers=auth).json()[0]
    assert listed["id"] == w["id"] and listed["permit_count"] == 2 and listed["is_active"] is True
    assert listed["permit_id"] in {p["id"] for p in permits}


def test_auto_booking_decrements_shared_timeline_inventory(client, auth, active_account, open_slots):
    _watch(client, auth, active_account)

    slots = client.get(
        f"{P}/slots",
        params={"account_id": active_account["id"], "date_from": D, "date_to": D},
        headers=auth,
    ).json()

    assert [slot["capacity_left"] for slot in slots] == [2, 2]
    with db_session() as db:
        inventory = db.query(SlotInventory).filter_by(slot_date=D).order_by(SlotInventory.slot_period).all()
        assert len(inventory) == 2
        assert all(slot.capacity_left == 2 for slot in inventory)


def test_autobook_waits_30_seconds_between_global_booking_attempts(
    client, auth, active_account, open_slots, monkeypatch
):
    from app.services import otp_store, watch_service

    now = [1000.0]
    booking_times = []
    real_book = get_provider().__class__.book

    monkeypatch.setattr(otp_store.time, "time", lambda: now[0])
    monkeypatch.setattr(watch_service, "_AUTOBOOK_INTERVAL_SECONDS", 30)
    monkeypatch.setattr(
        watch_service.time,
        "sleep",
        lambda seconds: now.__setitem__(0, now[0] + seconds),
    )

    def record_booking(self, token, slot, visitors):
        booking_times.append(now[0])
        return real_book(self, token, slot, visitors)

    monkeypatch.setattr(get_provider().__class__, "book", record_booking)
    _watch(client, auth, active_account)

    assert len(booking_times) == 2
    assert booking_times[1] - booking_times[0] >= 30


def test_autobook_permit_email_is_disabled_by_default(client, auth, active_account, open_slots, sent_mail):
    mail_count = len(sent_mail)

    watch = _watch(client, auth, active_account)

    assert watch["email_on_booking"] is False
    assert watch["email_on_slot_found"] is False
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 2
    assert len(sent_mail) == mail_count


def test_autobook_permit_email_can_be_enabled(client, auth, active_account, open_slots, sent_mail):
    mail_count = len(sent_mail)

    watch = _watch(client, auth, active_account, email_on_booking=True)

    assert watch["email_on_booking"] is True
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 2
    booking_emails = sent_mail[mail_count:]
    assert len(booking_emails) == 2
    assert all(email["to"] == "a@x.com" for email in booking_emails)


@pytest.mark.parametrize(("slot_count", "email_count"), [(1, 1), (10, 1), (11, 2), (21, 3)])
def test_slot_alert_emails_work_without_autobook_and_are_batched(
    client,
    auth,
    active_account,
    monkeypatch,
    sent_mail,
    slot_count,
    email_count,
):
    slots = [
        Slot(
            id=f"{D + timedelta(days=index)}:morning",
            date=D + timedelta(days=index),
            period="morning",
            capacity_left=3,
        )
        for index in range(slot_count)
    ]
    monkeypatch.setattr(
        get_provider().__class__,
        "list_slots",
        lambda self, token, date_from, date_to: slots,
    )
    mail_count = len(sent_mail)

    response = client.post(
        f"{P}/watches",
        json={
            "account_id": active_account["id"],
            "date_from": str(D),
            "date_to": str(D + timedelta(days=slot_count - 1)),
            "visitors": 2,
            "auto_book": False,
            "email_on_slot_found": True,
        },
        headers=auth,
    )

    assert response.status_code == 201
    assert response.json()["email_on_slot_found"] is True
    assert response.json()["auto_book"] is False
    assert client.get(f"{P}/permits", headers=auth).json() == []
    alert_emails = sent_mail[mail_count:]
    assert len(alert_emails) == email_count
    assert all(email["to"] == "a@x.com" for email in alert_emails)
    for batch_index, email in enumerate(alert_emails):
        expected_count = min(10, slot_count - batch_index * 10)
        assert email["html"].count('class="timeline-row"') == expected_count
        assert "مشاهدة جميع المواعيد" in email["html"]
        assert "#available-slots" in email["html"]

    alert = next(
        notification
        for notification in client.get(f"{P}/notifications", headers=auth).json()
        if notification["kind"] == "slot_available"
    )
    assert alert["payload"]["total"] == slot_count
    assert len(alert["payload"]["slots"]) == slot_count
    assert client.post(f"{P}/watches/{response.json()['id']}/check", headers=auth).status_code == 200
    assert len(sent_mail) == mail_count + email_count


def test_autobook_respects_preferred_period_and_does_not_repeat_a_slot(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account, period="evening")
    permits = client.get(f"{P}/permits", headers=auth).json()
    assert len(permits) == 1 and permits[0]["slot_period"] == "evening"

    checked = client.post(f"{P}/watches/{w['id']}/check", headers=auth)

    assert checked.status_code == 200 and checked.json()["is_active"] is True
    assert checked.json()["permit_count"] == 1
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 1


def test_enabling_autobook_later_books_immediately(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account, auto_book=False)
    assert client.get(f"{P}/permits", headers=auth).json() == []
    client.patch(f"{P}/watches/{w['id']}", json={"auto_book": True}, headers=auth)
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 2
    assert client.get(f"{P}/watches", headers=auth).json()[0]["is_active"] is True


def test_check_now_endpoint_books_and_is_idempotent(client, auth, active_account, open_slots):
    w = _watch(client, auth, active_account, auto_book=False)
    client.patch(f"{P}/watches/{w['id']}", json={"auto_book": True, "is_active": False}, headers=auth)  # paused: no background run
    assert client.post(f"{P}/watches/{w['id']}/check", headers=auth).status_code == 409  # paused
    client.patch(f"{P}/watches/{w['id']}", json={"is_active": True, "auto_book": False}, headers=auth)
    r = client.post(f"{P}/watches/{w['id']}/check", headers=auth)
    assert r.status_code == 200 and r.json()["permit_id"] is None and r.json()["last_checked_at"]
    assert len(client.get(f"{P}/permits", headers=auth).json()) == 0


def test_watch_with_existing_permit_books_other_matching_slots(client, auth, active_account, open_slots):
    from app.services.booking_service import book_slot

    w = _watch(client, auth, active_account, auto_book=False)
    with db_session() as db:
        watch = db.get(Watch, w["id"])
        account = db.get(NusukAccount, active_account["id"])
        book_slot(db, account, open_slots[0], 2, watch)
        watch.auto_book = True
        db.commit()

    r = client.post(f"{P}/watches/{w['id']}/check", headers=auth)

    permits = client.get(f"{P}/permits", headers=auth).json()
    assert r.status_code == 200 and r.json()["is_active"] is True and r.json()["permit_count"] == 2
    assert {p["slot_period"] for p in permits} == {"morning", "evening"}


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


def test_autobook_with_the_unpatched_Nusk_provider(client, auth, active_account):
    """The provider's available matching date/period slots are all booked once."""
    date_from = date.today() + timedelta(days=1)
    date_to = date_from + timedelta(days=1)
    available = client.get(
        f"{P}/slots",
        params={"account_id": active_account["id"], "date_from": date_from, "date_to": date_to},
        headers=auth,
    ).json()
    assert len(available) > 3
    body = {"account_id": active_account["id"], "date_from": str(date_from),
            "date_to": str(date_to), "visitors": 1, "auto_book": True}
    watch = client.post(f"{P}/watches", json=body, headers=auth).json()
    permits = client.get(f"{P}/permits", headers=auth).json()
    slots = {(p["slot_date"], p["slot_period"]) for p in permits}
    assert len(permits) == len(available) and len(slots) == len(permits)
    listed = client.get(f"{P}/watches", headers=auth).json()[0]
    assert listed["id"] == watch["id"] and listed["is_active"] is True and listed["permit_count"] == len(permits)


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
    permits = client.get(f"{P}/permits", headers=auth).json()
    resumed = client.get(f"{P}/watches", headers=auth).json()[0]
    assert len(permits) == 2 and resumed["is_active"] is True  # resumed and booked without manual re-enabling


def test_repeated_provider_error_notifies_once(client, auth, active_account, open_slots, monkeypatch):
    def down(self, token, slot, visitors):
        raise ProviderError("down")

    monkeypatch.setattr(get_provider().__class__, "book", down)
    w = _watch(client, auth, active_account)
    for _ in range(2):
        client.post(f"{P}/watches/{w['id']}/check", headers=auth)
    with db_session() as db:
        assert db.query(Notification).filter_by(kind="error").count() == 1
