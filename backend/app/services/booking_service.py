from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import NusukAccount, Permit, Watch
from app.services.account_service import mark_expired, session_token
from app.services.errors import SessionExpired
from app.services.notification_service import notify
from app.services.providers import get_provider
from app.services.providers.base import Slot
from app.services.qr_service import extract_qr


def apply_mock_reservations(db: Session, slots: list[Slot]) -> list[Slot]:
    if get_settings().provider != "mock" or not slots:
        return slots

    booked = db.execute(
        select(Permit.slot_date, Permit.slot_period, func.sum(Permit.visitors))
        .where(
            Permit.source == "mock",
            Permit.slot_date >= min(slot.date for slot in slots),
            Permit.slot_date <= max(slot.date for slot in slots),
        )
        .group_by(Permit.slot_date, Permit.slot_period)
    ).all()
    booked_by_slot = {(slot_date, period): int(visitors) for slot_date, period, visitors in booked}
    return [
        Slot(
            id=slot.id,
            date=slot.date,
            period=slot.period,
            capacity_left=max(0, slot.capacity_left - booked_by_slot.get((slot.date, slot.period), 0)),
        )
        for slot in slots
    ]


def book_slot(db: Session, acc: NusukAccount, slot: Slot, visitors: int, watch: Watch | None = None) -> Permit:
    token = session_token(db, acc)
    try:
        result = get_provider().book(token, slot, visitors)
    except SessionExpired:
        mark_expired(db, acc)
        raise
    qr_png, qr_text = extract_qr(result.document, result.content_type)
    permit = Permit(
        user_id=acc.user_id,
        account_id=acc.id,
        watch_id=watch.id if watch else None,
        reference=result.reference,
        slot_date=slot.date,
        slot_period=slot.period,
        visitors=visitors,
        status="confirmed" if qr_png else "needs_review",
        source=get_settings().provider,
        qr_png=qr_png,
        qr_text=qr_text,
    )
    db.add(permit)
    notify(
        db, acc.user_id, "booked", f"تم الحجز: {slot.date} ({slot.period}) - مرجع {result.reference}",
        {"reference": result.reference, "date": slot.date.isoformat(), "period": slot.period, "visitors": visitors},
    )
    db.commit()
    return permit
