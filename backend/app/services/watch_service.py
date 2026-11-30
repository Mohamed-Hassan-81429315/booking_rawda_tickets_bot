import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import utcnow
from app.models import NusukAccount, Permit, Watch
from app.services.account_service import mark_expired, session_token
from app.services.booking_service import book_slot
from app.services.errors import ProviderError, ServiceError, SessionExpired, SlotUnavailable
from app.services.notification_service import notify
from app.services.providers import get_provider
from app.services.providers.base import Slot

log = logging.getLogger(__name__)


def matches(watch: Watch, slot: Slot) -> bool:
    return (
        watch.date_from <= slot.date <= watch.date_to
        and (watch.period == "any" or watch.period == slot.period)
        and slot.capacity_left >= watch.visitors
    )


def check_watch(db: Session, watch_id: int) -> None:
    watch = db.get(Watch, watch_id)
    if not watch or not watch.is_active:
        return
    acc = db.get(NusukAccount, watch.account_id)
    try:
        token = session_token(db, acc)
        slots = get_provider().list_slots(token, watch.date_from, watch.date_to)
    except SessionExpired:
        mark_expired(db, acc)
        watch.is_active = False
        watch.last_error = "session_expired"
        notify(
            db, watch.user_id, "session_expired", f"انتهت جلسة الحساب «{acc.label}». سجّل الدخول من جديد.",
            {"account": acc.label},
        )
        db.commit()
        return
    except ProviderError as exc:
        watch.last_error = exc.detail[:255]
        watch.last_checked_at = utcnow()
        db.commit()
        log.warning("watch %s provider error: %s", watch.id, exc.detail)
        return

    watch.last_error = None
    watch.last_checked_at = utcnow()
    found = [s for s in slots if matches(watch, s)]
    seen = set(watch.notified_slot_ids or [])
    fresh = [s for s in found if s.id not in seen]
    if fresh:  # one notification per check, however many slots opened
        first = fresh[0]
        message = (
            f"موعد متاح: {first.date} ({first.period}) - المتبقي {first.capacity_left}"
            if len(fresh) == 1
            else f"{len(fresh)} مواعيد متاحة"
        )
        slots = [{"date": s.date.isoformat(), "period": s.period, "capacity_left": s.capacity_left} for s in fresh[:20]]
        notify(db, watch.user_id, "slot_available", message, {"slots": slots, "total": len(fresh)})
    watch.notified_slot_ids = [s.id for s in found]  # reset when a slot closes, so it can re-notify
    db.commit()

    if watch.auto_book and found:
        already = db.scalar(select(Permit.id).where(Permit.watch_id == watch.id).limit(1))
        if already:
            return
        try:
            book_slot(db, acc, found[0], watch.visitors, watch)
            watch.is_active = False  # one permit per watch
            db.commit()
        except SlotUnavailable:
            log.info("watch %s: slot taken before booking", watch.id)
        except ServiceError as exc:
            notify(db, watch.user_id, "error", f"فشل الحجز التلقائي: {exc.detail}")
            db.commit()
