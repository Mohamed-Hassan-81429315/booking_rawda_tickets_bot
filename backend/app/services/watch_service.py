import logging
import time
from threading import Event, Thread
from urllib.parse import urlencode

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.base import utcnow
from app.db.session import db_session
from app.models import NusukAccount, Permit, User, Watch
from app.services.account_service import mark_expired, session_token
from app.services.booking_service import apply_Nusk_reservations, book_slot
from app.services import mailer
from app.services.errors import ProviderError, ServiceError, SessionExpired, SlotUnavailable
from app.services.email_templates import slot_availability_email
from app.services.notification_service import notify
from app.services.otp_store import OtpStore, get_store
from app.services.providers import get_provider
from app.services.providers.base import Slot

log = logging.getLogger(__name__)
_WATCH_LOCK_TTL = 120
_AUTOBOOK_LOCK_KEY = "autobook:global"
_AUTOBOOK_LOCK_TTL = 120
_AUTOBOOK_INTERVAL_SECONDS = 30


def _keep_lock(store: OtpStore, key: str, token: str, ttl: int, stop: Event) -> None:
    while not stop.wait(ttl / 3):
        try:
            if not store.renew_lock(key, token, ttl):
                log.warning("lock lease lost for %s", key)
                return
        except Exception:
            log.exception("failed to renew lock for %s", key)
            return


def _auto_book_slot(db: Session, account: NusukAccount, slot: Slot, watch: Watch) -> None:
    store = get_store()
    lock_token = None
    while lock_token is None:
        lock_token = store.try_lock(_AUTOBOOK_LOCK_KEY, _AUTOBOOK_LOCK_TTL)
        if lock_token is None:
            time.sleep(1)

    stop_renewal = Event()
    renewal = Thread(
        target=_keep_lock,
        args=(store, _AUTOBOOK_LOCK_KEY, lock_token, _AUTOBOOK_LOCK_TTL, stop_renewal),
        daemon=True,
    )
    renewal.start()
    try:
        book_slot(db, account, slot, watch.visitors, watch)
    finally:
        stop_renewal.set()
        renewal.join(timeout=1)
        if _AUTOBOOK_INTERVAL_SECONDS:
            if not store.renew_lock(_AUTOBOOK_LOCK_KEY, lock_token, _AUTOBOOK_INTERVAL_SECONDS):
                log.error("auto-book interval lock lease lost")
        else:
            store.unlock(_AUTOBOOK_LOCK_KEY, lock_token)


def matches(watch: Watch, slot: Slot) -> bool:
    return (
        watch.date_from <= slot.date <= watch.date_to
        and (watch.period == "any" or watch.period == slot.period)
        and slot.capacity_left >= watch.visitors
    )


def _send_slot_alert_emails(
    db: Session,
    watch: Watch,
    account: NusukAccount,
    fresh: list[Slot],
) -> None:
    user = db.get(User, watch.user_id)
    if user is None:
        raise RuntimeError(f"Watch {watch.id} has no associated user")

    if not mailer.smtp_configured():
        log.error(
            "Slot alert email not sent for watch %s: SMTP is not configured",
            watch.id,
        )
        notify(
            db,
            user.id,
            "error",
            "عُثر على مواعيد مطابقة، لكن تعذّر إرسالها بالبريد لأن خدمة البريد غير مُعدّة.",
        )
        db.commit()
        return

    settings = get_settings()
    query = urlencode(
        {
            "account_id": account.id,
            "date_from": watch.date_from.isoformat(),
            "date_to": watch.date_to.isoformat(),
            "visitors": watch.visitors,
        }
    )
    action_url = f"{settings.frontend_url.rstrip('/')}/dashboard?{query}#available-slots"
    if settings.is_production and not settings.frontend_url.startswith("https://"):
        action_url = None

    failed_batches = 0
    for offset in range(0, len(fresh), 10):
        batch = fresh[offset : offset + 10]
        subject, body, html = slot_availability_email(
            name=user.full_name or user.email.split("@")[0],
            slots=[
                (slot.date.isoformat(), slot.period, slot.capacity_left)
                for slot in batch
            ],
            action_url=action_url,
        )
        try:
            mailer.send_email(user.email, subject, body, html)
        except ProviderError as exc:
            failed_batches += 1
            log.error(
                "Slot alert email failed for watch %s batch starting at %s: %s",
                watch.id,
                offset + 1,
                exc.detail,
            )

    if failed_batches:
        notify(
            db,
            user.id,
            "error",
            f"عُثر على مواعيد مطابقة، لكن تعذّر إرسال {failed_batches} من رسائل البريد.",
        )
        db.commit()


def _session_lost(db: Session, watch: Watch, acc: NusukAccount) -> None:
    """The Nusuk session ended: pause the watch once and tell the owner. Logging in again resumes it."""
    mark_expired(db, acc)
    watch.is_active = False
    watch.last_error = "session_expired"
    notify(
        db, watch.user_id, "session_expired", f"انتهت جلسة الحساب «{acc.label}». سجّل الدخول من جديد.",
        {"account": acc.label},
    )
    db.commit()


def check_watch(db: Session, watch_id: int) -> None:
    watch = db.get(Watch, watch_id)
    if not watch or not watch.is_active:
        return
    booked_slots = set(
        db.execute(select(Permit.slot_date, Permit.slot_period).where(Permit.watch_id == watch.id)).all()
    )
    acc = db.get(NusukAccount, watch.account_id)
    prev_error = watch.last_error  # so the same error is not notified again on every 30s cycle
    try:
        token = session_token(db, acc)
        slots = apply_Nusk_reservations(db, get_provider().list_slots(token, watch.date_from, watch.date_to))
    except SessionExpired:
        _session_lost(db, watch, acc)
        return
    except ProviderError as exc:
        error = exc.detail[:255]
        if prev_error != error:
            notify(db, watch.user_id, "error", f"تعذّر فحص المواعيد: {error}")
        watch.last_error = error
        watch.last_checked_at = utcnow()
        db.commit()
        log.warning("watch %s provider error: %s", watch.id, exc.detail)
        return

    watch.last_error = None
    watch.last_checked_at = utcnow()
    found = [
        s for s in slots
        if matches(watch, s) and (s.date, s.period) not in booked_slots
    ]
    seen = set(watch.notified_slot_ids or [])
    fresh = [s for s in found if s.id not in seen]
    if fresh:  # one notification per check, however many slots opened
        first = fresh[0]
        message = (
            f"موعد متاح: {first.date} ({first.period}) - المتبقي {first.capacity_left}"
            if len(fresh) == 1
            else f"{len(fresh)} مواعيد متاحة"
        )
        notification_slots = [
            {"date": s.date.isoformat(), "period": s.period, "capacity_left": s.capacity_left}
            for s in fresh
        ]
        notify(
            db,
            watch.user_id,
            "slot_available",
            message,
            {"slots": notification_slots, "total": len(fresh), "account_id": acc.id},
        )
    watch.notified_slot_ids = [s.id for s in found]  # reset when a slot closes, so it can re-notify
    db.commit()

    if fresh and watch.email_on_slot_found:
        _send_slot_alert_emails(db, watch, acc, fresh)

    if watch.auto_book and found:
        booked_any = False
        for slot in found:
            try:
                _auto_book_slot(db, acc, slot, watch)
                booked_slots.add((slot.date, slot.period))
                booked_any = True
            except SlotUnavailable:
                log.info("watch %s: slot %s taken before booking, trying next", watch.id, slot.id)
            except SessionExpired:  # session ended between listing and booking: pause once, resume on re-login
                _session_lost(db, watch, acc)
                return
            except ServiceError as exc:
                if prev_error != exc.detail[:255]:
                    notify(db, watch.user_id, "error", f"فشل الحجز التلقائي: {exc.detail}")
                watch.last_error = exc.detail[:255]
                db.commit()
                return
            except Exception:  # never fail silently
                log.exception("watch %s: unexpected error while auto-booking", watch.id)
                db.rollback()
                if prev_error != "unexpected_error":
                    notify(db, watch.user_id, "error", "تعذّر الحجز التلقائي بسبب خطأ غير متوقع. راجع سجل الخادم.")
                watch.last_error = "unexpected_error"
                db.commit()
                return
        if not booked_any and prev_error != "slots_taken":
            notify(db, watch.user_id, "error", "المواعيد المتاحة حُجزت قبل إتمام الحجز. ستستمر المراقبة.")
        if not booked_any:
            watch.last_error = "slots_taken"
            db.commit()


def run_locked(watch_id: int) -> bool:
    """Run one check under a per-watch lock (prevents overlapping checks and double booking).
    Returns False when another check of the same watch is already running."""
    store = get_store()
    key = f"watch:{watch_id}"
    lock_token = store.try_lock(key, _WATCH_LOCK_TTL)
    if lock_token is None:
        return False
    stop_renewal = Event()
    renewal = Thread(
        target=_keep_lock,
        args=(store, key, lock_token, _WATCH_LOCK_TTL, stop_renewal),
        daemon=True,
    )
    renewal.start()
    try:
        with db_session() as db:
            try:
                check_watch(db, watch_id)
            except Exception:
                log.exception("watch %s: check failed", watch_id)
                db.rollback()
                w = db.get(Watch, watch_id)
                if w:
                    if w.last_error != "unexpected_error":
                        notify(db, w.user_id, "error", "تعذّر فحص المواعيد بسبب خطأ غير متوقع. ستستمر المحاولة تلقائيًا.")
                    w.last_error = "unexpected_error"
                    w.last_checked_at = utcnow()
                    db.commit()
    finally:
        stop_renewal.set()
        renewal.join(timeout=1)
        store.unlock(key, lock_token)
    return True
