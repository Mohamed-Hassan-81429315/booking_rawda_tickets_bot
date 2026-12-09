import io
import re
from datetime import date, datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse

import jwt
from PIL import Image

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_permit_qr_download_token,
    decode_access_token,
    decode_permit_qr_download_token,
)
from app.db.session import db_session
from app.models import Notification, Permit, SlotInventory, Watch
from app.services.watch_service import check_watch

P = "/api/v1"


def test_permit_qr_download_tokens_are_scoped_and_expire():
    token = create_permit_qr_download_token(permit_id=5, user_id=9)
    assert decode_permit_qr_download_token(token) == (9, 5)
    assert decode_access_token(token) is None

    expired = jwt.encode(
        {
            "sub": "permit-qr-download",
            "purpose": "permit_qr_download",
            "permit_id": 5,
            "user_id": 9,
            "exp": datetime.now(timezone.utc) - timedelta(seconds=1),
        },
        get_settings().secret_key,
        algorithm="HS256",
    )
    assert decode_permit_qr_download_token(expired) is None
    assert decode_permit_qr_download_token(create_access_token(9)) is None


def test_auth_required(client):
    assert client.get(f"{P}/accounts").status_code == 401
    assert client.post(f"{P}/auth/login", json={"email": "no@x.com", "password": "password123"}).status_code == 401


def test_guest_session_creates_unique_user_and_authenticates(client):
    first = client.post(f"{P}/auth/guest", json={"full_name": "First Last"})
    second = client.post(f"{P}/auth/guest", json={"full_name": "First Last"})

    assert first.status_code == 201
    assert second.status_code == 201
    first_token = first.json()["access_token"]
    second_token = second.json()["access_token"]
    assert first_token != second_token

    first_user = client.get(f"{P}/auth/me", headers={"Authorization": f"Bearer {first_token}"})
    second_user = client.get(f"{P}/auth/me", headers={"Authorization": f"Bearer {second_token}"})
    assert first_user.status_code == 200
    assert second_user.status_code == 200
    assert first_user.json()["full_name"] == "First Last"
    assert second_user.json()["full_name"] == "First Last"
    assert first_user.json()["id"] != second_user.json()["id"]
    assert first_user.json()["email"] != second_user.json()["email"]

    account = client.post(
        f"{P}/accounts",
        json={"label": "First", "identifier": "first-last@gmail.com"},
        headers={"Authorization": f"Bearer {first_token}"},
    )
    assert account.status_code == 201
    assert account.json()["label"] == "First"
    assert account.json()["identifier"] == "first-last@gmail.com"


def _start(client, auth, identifier="u@x.com"):
    acc = client.post(f"{P}/accounts", json={"label": "A", "identifier": identifier}, headers=auth).json()
    assert client.post(f"{P}/accounts/{acc['id']}/login/start", headers=auth).status_code == 202
    return acc


def _verify(client, auth, acc, otp):
    return client.post(f"{P}/accounts/{acc['id']}/login/verify", json={"otp": otp}, headers=auth)


def test_otp_is_emailed_to_account_owner(client, auth, sent_mail):
    _start(client, auth, "owner@x.com")
    assert len(sent_mail) == 1 and sent_mail[0]["to"] == "owner@x.com"
    assert "رمز التحقق" in sent_mail[0]["body"]


def test_account_otp_resend_is_rate_limited(client, auth, sent_mail):
    acc = _start(client, auth)

    response = client.post(f"{P}/accounts/{acc['id']}/login/start", headers=auth)

    assert response.status_code == 429
    assert len(sent_mail) == 1


def test_account_identifier_must_be_an_email_address(client, auth):
    response = client.post(
        f"{P}/accounts",
        json={"label": "Main", "identifier": "0501234567"},
        headers=auth,
    )
    assert response.status_code == 422


def test_account_name_and_email_must_be_unique_per_user(client, auth):
    def create(label, identifier):
        return client.post(
            f"{P}/accounts",
            json={"label": label, "identifier": identifier},
            headers=auth,
        )

    assert create("Primary Account", "first@example.com").status_code == 201
    duplicate_email = create("Secondary", "FIRST@example.com")
    assert duplicate_email.status_code == 409
    assert "بريدًا إلكترونيًا مختلفًا" in duplicate_email.json()["detail"]

    duplicate_name = create("  primary   account  ", "second@example.com")
    assert duplicate_name.status_code == 409
    assert "هذا الحساب موجود بالفعل بهذا الاسم" in duplicate_name.json()["detail"]

    other_user = client.post(
        f"{P}/auth/register",
        json={"email": "other@x.com", "password": "password123"},
    ).json()
    other_auth = {"Authorization": f"Bearer {other_user['access_token']}"}
    same_fields_for_other_user = client.post(
        f"{P}/accounts",
        json={"label": "Primary", "identifier": "first@example.com"},
        headers=other_auth,
    )
    assert same_fields_for_other_user.status_code == 201
    assert create("   ", "blank@example.com").status_code == 422


def test_wrong_otp_rejected_and_code_is_single_use(client, auth, sent_mail):
    from tests.conftest import otp_from

    acc = _start(client, auth)
    code = otp_from(sent_mail[0])
    wrong = "000000" if code != "000000" else "111111"
    assert _verify(client, auth, acc, wrong).status_code == 400
    assert _verify(client, auth, acc, code).status_code == 200
    assert _verify(client, auth, acc, code).status_code == 400  # already used


def test_otp_locks_after_too_many_wrong_guesses(client, auth, sent_mail):
    from tests.conftest import otp_from

    acc = _start(client, auth)
    code = otp_from(sent_mail[0])
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        assert _verify(client, auth, acc, wrong).status_code == 400
    assert _verify(client, auth, acc, code).status_code == 400  # locked even with the right code


def test_accounts_are_isolated(client, auth, active_account):
    other = client.post(f"{P}/auth/register", json={"email": "b@x.com", "password": "password123"}).json()
    h = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get(f"{P}/accounts", headers=h).json() == []
    assert client.delete(f"{P}/accounts/{active_account['id']}", headers=h).status_code == 404


def test_slots_and_manual_booking_yield_qr(client, auth, active_account, monkeypatch, sent_mail):
    from app.services.providers import get_provider
    from app.services.providers.base import Slot

    d = date.today() + timedelta(days=1)
    sample_slots = [
        Slot(f"{d}:morning", d, "morning", 2),
        Slot(f"{d}:afternoon", d, "afternoon", 0),
        Slot(f"{d}:evening", d, "evening", 1),
    ]
    monkeypatch.setattr(get_provider().__class__, "list_slots", lambda self, token, date_from, date_to: sample_slots)
    slots = client.get(
        f"{P}/slots", params={"account_id": active_account["id"], "date_from": d, "date_to": d}, headers=auth
    ).json()
    assert [s["capacity_left"] for s in slots] == [2, 1]
    s = slots[0]
    r = client.post(
        f"{P}/permits/book",
        json={"account_id": active_account["id"], "slot_id": s["id"], "date": s["date"], "period": s["period"], "visitors": 2},
        headers=auth,
    )
    assert r.status_code == 201 and r.json()["has_qr"] and r.json()["status"] == "confirmed"
    assert r.json()["source"] == "Nusuk_Rawda"
    confirmation = sent_mail[-1]
    assert confirmation["to"] == "a@x.com"
    assert r.json()["reference"] in confirmation["html"]
    assert "cid:permit-qr" in confirmation["html"]
    assert "تنزيل صورة التصريح" in confirmation["html"]
    download_url = re.search(
        r'href="([^"]+/permits/download-image\?token=[^"]+)"',
        confirmation["html"],
    ).group(1)
    token = parse_qs(urlparse(download_url).query)["token"][0]
    downloaded_permit = client.get(f"{P}/permits/download-image", params={"token": token})
    assert downloaded_permit.status_code == 200
    assert downloaded_permit.headers["content-type"] == "image/png"
    assert downloaded_permit.headers["content-disposition"].endswith(
        f'permit-{r.json()["reference"]}.png"'
    )
    with Image.open(io.BytesIO(downloaded_permit.content)) as permit_image:
        assert permit_image.size == (1440, 1920)
        assert permit_image.format == "PNG"
    from app.services.qr_service import extract_qr

    original_qr_text = extract_qr(confirmation["inline_png"], "image/png")[1]
    downloaded_qr_text = extract_qr(downloaded_permit.content, "image/png")[1]
    assert original_qr_text and downloaded_qr_text == original_qr_text
    assert confirmation["inline_png"].startswith(b"\x89PNG\r\n\x1a\n")
    remaining = client.get(
        f"{P}/slots", params={"account_id": active_account["id"], "date_from": d, "date_to": d}, headers=auth
    ).json()
    assert [s["capacity_left"] for s in remaining] == [1]
    stale_booking = client.post(
        f"{P}/permits/book",
        json={"account_id": active_account["id"], "slot_id": s["id"], "date": s["date"], "period": s["period"], "visitors": 2},
        headers=auth,
    )
    assert stale_booking.status_code == 409
    listed = client.get(f"{P}/permits", headers=auth)
    assert listed.status_code == 200 and listed.json()[0]["source"] == "Nusuk_Rawda"
    qr = client.get(f"{P}/permits/{r.json()['id']}/qr", headers=auth)
    assert qr.status_code == 200 and qr.content.startswith(b"\x89PNG")


def test_remaining_slot_capacity_is_persisted_and_shared_after_booking(
    client, auth, active_account, monkeypatch, sent_mail
):
    from app.services.providers import get_provider
    from app.services.providers.base import Slot

    d = date.today() + timedelta(days=9)
    slot = Slot(f"{d}:morning", d, "morning", 10)
    monkeypatch.setattr(get_provider().__class__, "list_slots", lambda self, token, date_from, date_to: [slot])
    params = {"account_id": active_account["id"], "date_from": d, "date_to": d}
    headers = auth

    initial = client.get(f"{P}/slots", params=params, headers=headers).json()
    assert initial[0]["capacity_left"] == 10

    response = client.post(
        f"{P}/permits/book",
        json={
            "account_id": active_account["id"],
            "slot_id": slot.id,
            "date": str(d),
            "period": slot.period,
            "visitors": 2,
        },
        headers=headers,
    )
    assert response.status_code == 201

    latest = client.get(f"{P}/slots", params=params, headers=headers).json()
    assert latest[0]["capacity_left"] == 8

    other_user = client.post(
        f"{P}/auth/register",
        json={"email": "other-user@x.com", "password": "password123"},
    ).json()
    other_auth = {"Authorization": f"Bearer {other_user['access_token']}"}
    other_account = client.post(
        f"{P}/accounts",
        json={"label": "Other", "identifier": "other-account@x.com"},
        headers=other_auth,
    ).json()
    assert client.post(
        f"{P}/accounts/{other_account['id']}/login/start",
        headers=other_auth,
    ).status_code == 202
    from tests.conftest import otp_from

    assert client.post(
        f"{P}/accounts/{other_account['id']}/login/verify",
        json={"otp": otp_from(sent_mail[-1])},
        headers=other_auth,
    ).status_code == 200
    other_params = {**params, "account_id": other_account["id"]}
    other_user_slots = client.get(f"{P}/slots", params=other_params, headers=other_auth).json()
    assert other_user_slots[0]["capacity_left"] == 8

    with db_session() as db:
        inventory = db.query(SlotInventory).filter_by(slot_date=d, slot_period="morning").one()
        assert inventory.capacity_left == 8


def test_stale_provider_snapshot_does_not_restore_booked_capacity(
    client, auth, active_account, monkeypatch
):
    from types import SimpleNamespace

    from app.core.config import get_settings
    from app.services import booking_service
    from app.services.providers import get_provider
    from app.services.providers.base import Slot

    d = date.today() + timedelta(days=10)
    reported_capacity = [10]
    monkeypatch.setattr(
        get_provider().__class__,
        "list_slots",
        lambda self, token, date_from, date_to: [
            Slot(f"{d}:morning", d, "morning", reported_capacity[0])
        ],
    )
    settings = get_settings()
    monkeypatch.setattr(
        booking_service,
        "get_settings",
        lambda: SimpleNamespace(
            provider="Official",
            is_production=settings.is_production,
            api_public_url=settings.api_public_url,
        ),
    )
    params = {"account_id": active_account["id"], "date_from": d, "date_to": d}
    initial = client.get(f"{P}/slots", params=params, headers=auth).json()
    assert initial[0]["capacity_left"] == 10

    response = client.post(
        f"{P}/permits/book",
        json={
            "account_id": active_account["id"],
            "slot_id": f"{d}:morning",
            "date": str(d),
            "period": "morning",
            "visitors": 2,
        },
        headers=auth,
    )
    assert response.status_code == 201

    refreshed = client.get(f"{P}/slots", params=params, headers=auth).json()
    assert refreshed[0]["capacity_left"] == 8
    with db_session() as db:
        inventory = db.query(SlotInventory).filter_by(slot_date=d, slot_period="morning").one()
        assert inventory.provider_capacity == 10
        assert inventory.pending_booked == 2
        assert inventory.capacity_left == 8

    reported_capacity[0] = 8
    refreshed_provider_capacity = client.get(f"{P}/slots", params=params, headers=auth).json()
    assert refreshed_provider_capacity[0]["capacity_left"] == 8
    with db_session() as db:
        inventory = db.query(SlotInventory).filter_by(slot_date=d, slot_period="morning").one()
        assert inventory.provider_capacity == 8
        assert inventory.pending_booked == 0
        assert inventory.capacity_left == 8


def test_legacy_inventory_keeps_capacity_after_provider_sync(client, auth, active_account, monkeypatch):
    from types import SimpleNamespace

    from app.core.config import get_settings
    from app.services import booking_service
    from app.services.providers import get_provider
    from app.services.providers.base import Slot

    d = date.today() + timedelta(days=11)
    slot = Slot(f"{d}:morning", d, "morning", 10)
    monkeypatch.setattr(
        get_provider().__class__,
        "list_slots",
        lambda self, token, date_from, date_to: [slot],
    )
    settings = get_settings()
    monkeypatch.setattr(
        booking_service,
        "get_settings",
        lambda: SimpleNamespace(
            provider="Official",
            is_production=settings.is_production,
            api_public_url=settings.api_public_url,
        ),
    )
    with db_session() as db:
        db.add(
            SlotInventory(
                slot_date=d,
                slot_period="morning",
                capacity_left=8,
            )
        )
        db.commit()

    params = {"account_id": active_account["id"], "date_from": d, "date_to": d}
    for _ in range(2):
        response = client.get(f"{P}/slots", params=params, headers=auth)
        assert response.json()[0]["capacity_left"] == 8
    with db_session() as db:
        inventory = db.query(SlotInventory).filter_by(slot_date=d, slot_period="morning").one()
        assert inventory.provider_capacity == 10
        assert inventory.pending_booked == 2
        assert inventory.capacity_left == 8


def test_booking_email_failure_does_not_hide_successful_booking(client, auth, active_account, monkeypatch):
    from app.services import mailer
    from app.services.errors import ProviderError
    from app.services.providers import get_provider
    from app.services.providers.base import Slot

    d = date.today() + timedelta(days=1)
    monkeypatch.setattr(
        get_provider().__class__,
        "list_slots",
        lambda self, token, date_from, date_to: [Slot(f"{d}:morning", d, "morning", 2)],
    )

    def fail_email(*args, **kwargs):
        raise ProviderError("mail unavailable")

    monkeypatch.setattr(mailer, "send_email", fail_email)
    r = client.post(
        f"{P}/permits/book",
        json={
            "account_id": active_account["id"],
            "slot_id": f"{d}:morning",
            "date": str(d),
            "period": "morning",
            "visitors": 1,
        },
        headers=auth,
    )

    assert r.status_code == 201 and r.json()["status"] == "confirmed"
    assert client.get(f"{P}/permits", headers=auth).json()[0]["id"] == r.json()["id"]
    errors = [n for n in client.get(f"{P}/notifications", headers=auth).json() if n["kind"] == "error"]
    assert any("تعذّر إرسال بريد التأكيد" in n["message"] for n in errors)


def test_monitor_notifies_once_and_auto_books(client, auth, active_account, monkeypatch):
    from app.services import watch_service
    from app.services.providers.base import Slot

    d = date.today() + timedelta(days=2)
    monkeypatch.setattr(
        watch_service.get_provider().__class__, "list_slots",
        lambda self, t, a, b: [Slot(f"{d}:morning", d, "morning", 4)],
    )
    w = client.post(
        f"{P}/watches",
        json={"account_id": active_account["id"], "date_from": str(d), "date_to": str(d), "visitors": 2, "auto_book": False},
        headers=auth,
    ).json()
    with db_session() as db:
        check_watch(db, w["id"])
        check_watch(db, w["id"])  # no duplicate notification
        assert db.query(Notification).filter_by(kind="slot_available").count() == 1
    client.patch(f"{P}/watches/{w['id']}", json={"auto_book": True}, headers=auth)
    with db_session() as db:
        check_watch(db, w["id"])
        check_watch(db, w["id"])  # no double booking
        assert db.query(Permit).count() == 1
        assert db.get(Watch, w["id"]).is_active is True


def test_expired_session_pauses_watch(client, auth, active_account):
    from app.models import NusukAccount

    d = date.today() + timedelta(days=1)
    w = client.post(
        f"{P}/watches", json={"account_id": active_account["id"], "date_from": str(d), "date_to": str(d)}, headers=auth
    ).json()
    with db_session() as db:
        db.get(NusukAccount, active_account["id"]).session_enc = None
        db.commit()
        check_watch(db, w["id"])
        assert db.get(Watch, w["id"]).is_active is False
        assert db.query(Notification).filter_by(kind="session_expired").count() == 1


def test_watch_validation(client, auth, active_account):
    r = client.post(
        f"{P}/watches",
        json={"account_id": active_account["id"], "date_from": "2026-12-10", "date_to": "2026-12-01"},
        headers=auth,
    )
    assert r.status_code == 422


def test_register_stores_full_name(client):
    r = client.post(f"{P}/auth/register", json={"email": "n@x.com", "password": "password123", "full_name": "محمد حسن"})
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get(f"{P}/auth/me", headers=h).json()["full_name"] == "محمد حسن"


def test_many_new_slots_make_one_notification_with_payload(client, auth, active_account, monkeypatch):
    from app.services import watch_service
    from app.services.providers.base import Slot

    d = date.today() + timedelta(days=2)
    slots = [Slot(f"{d}:{p}", d, p, 4) for p in ("morning", "afternoon", "evening")]
    monkeypatch.setattr(watch_service.get_provider().__class__, "list_slots", lambda self, t, a, b: slots)
    w = client.post(
        f"{P}/watches", json={"account_id": active_account["id"], "date_from": str(d), "date_to": str(d)}, headers=auth
    ).json()
    with db_session() as db:
        check_watch(db, w["id"])
    notes = client.get(f"{P}/notifications", headers=auth).json()
    assert len(notes) == 1 and notes[0]["payload"]["total"] == 3 and len(notes[0]["payload"]["slots"]) == 3
    assert notes[0]["payload"]["account_id"] == active_account["id"]


def test_mark_single_notification_read_and_isolation(client, auth, active_account):
    from app.models import Notification

    with db_session() as db:
        db.add(Notification(user_id=1, kind="error", message="x"))
        db.commit()
    nid = client.get(f"{P}/notifications", headers=auth).json()[0]["id"]
    other = client.post(f"{P}/auth/register", json={"email": "z@x.com", "password": "password123"}).json()
    h2 = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.post(f"{P}/notifications/{nid}/read", headers=h2).status_code == 404
    assert client.post(f"{P}/notifications/{nid}/read", headers=auth).status_code == 204
    assert client.get(f"{P}/notifications", headers=auth).json()[0]["is_read"] is True


def test_delete_all_notifications_only_removes_current_users(client, auth):
    own_user_id = client.get(f"{P}/auth/me", headers=auth).json()["id"]
    other = client.post(
        f"{P}/auth/register",
        json={"email": "other@x.com", "password": "password123"},
    ).json()
    other_auth = {"Authorization": f"Bearer {other['access_token']}"}
    other_user_id = client.get(f"{P}/auth/me", headers=other_auth).json()["id"]

    with db_session() as db:
        db.add_all(
            [
                Notification(user_id=own_user_id, kind="error", message="own notification"),
                Notification(user_id=other_user_id, kind="error", message="another user's notification"),
            ]
        )
        db.commit()

    response = client.delete(f"{P}/notifications", headers=auth)

    assert response.status_code == 204
    assert client.get(f"{P}/notifications", headers=auth).json() == []
    remaining = client.get(f"{P}/notifications", headers=other_auth).json()
    assert len(remaining) == 1
    assert remaining[0]["message"] == "another user's notification"
