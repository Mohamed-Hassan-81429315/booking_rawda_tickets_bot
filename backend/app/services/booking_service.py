
import logging
from urllib.parse import quote

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_permit_qr_download_token
from app.models import NusukAccount, Permit, SlotInventory, User, Watch
from app.services import mailer
from app.services.account_service import mark_expired, session_token
from app.services.email_templates import booking_confirmation_email
from app.services.errors import ProviderError, SessionExpired
from app.services.notification_service import notify
from app.services.providers import get_provider
from app.services.providers.base import Slot
from app.services.qr_service import extract_qr

log = logging.getLogger(__name__)


def apply_slot_inventory(db: Session, slots: list[Slot]) -> list[Slot]:
    if not slots:
        return []

    nusuk_provider = get_settings().provider == "https://services.nusuk.sa/nusuk-svc"
    out = []
    for slot in slots:
        inventory = db.scalar(
            select(SlotInventory)
            .where(
                SlotInventory.slot_date == slot.date,
                SlotInventory.slot_period == slot.period,
            )
            .with_for_update()
        )
        if inventory is None:
            already_booked = 0
            if nusuk_provider:
                already_booked = int(
                    db.scalar(
                        select(func.coalesce(func.sum(Permit.visitors), 0)).where(
                            Permit.slot_date == slot.date,
                            Permit.slot_period == slot.period,
                        )
                    )
                    or 0
                )
            inventory = SlotInventory(
                slot_date=slot.date,
                slot_period=slot.period,
                capacity_left=max(0, slot.capacity_left - already_booked),
                provider_capacity=None if nusuk_provider else slot.capacity_left,
            )
            db.add(inventory)
            db.flush()
        elif not nusuk_provider:
            if inventory.provider_capacity is None:
                inventory.provider_capacity = slot.capacity_left
                inventory.pending_booked = max(
                    inventory.pending_booked,
                    slot.capacity_left - inventory.capacity_left,
                )
                inventory.capacity_left = max(
                    0, slot.capacity_left - inventory.pending_booked
                )
            else:
                if slot.capacity_left < inventory.provider_capacity:
                    reflected = inventory.provider_capacity - slot.capacity_left
                    inventory.pending_booked = max(0, inventory.pending_booked - reflected)
                inventory.provider_capacity = slot.capacity_left
                inventory.capacity_left = max(
                    0, slot.capacity_left - inventory.pending_booked
                )

        out.append(
            Slot(
                id=slot.id,
                date=slot.date,
                period=slot.period,
                capacity_left=inventory.capacity_left,
            )
        )
    return out


def _decrement_slot_inventory(db: Session, slot: Slot, visitors: int) -> None:
    inventory = db.scalar(
        select(SlotInventory)
        .where(
            SlotInventory.slot_date == slot.date,
            SlotInventory.slot_period == slot.period,
        )
        .with_for_update()
    )
    if inventory is None:
        inventory = SlotInventory(
            slot_date=slot.date,
            slot_period=slot.period,
            capacity_left=max(0, slot.capacity_left),
        )
        db.add(inventory)
        db.flush()
    inventory.capacity_left = max(0, inventory.capacity_left - visitors)
    if inventory.provider_capacity is not None:
        inventory.pending_booked += visitors


def _send_booking_email(
    db: Session,
    permit: Permit,
    acc: NusukAccount,
    qr_png: bytes | None,
) -> None:
    user = db.get(User, permit.user_id)

    if user is None:
        raise RuntimeError(
            f"Permit {permit.id} has no associated user"
        )

    if not mailer.smtp_configured():
        log.error(
            "Booking confirmation email not sent for permit %s: "
            "SMTP is not configured",
            permit.id,
        )
        notify(
            db,
            user.id,
            "error",
            "تم الحجز، لكن لم يُرسل بريد التأكيد لأن خدمة البريد غير مُعدّة.",
        )
        db.commit()
        return

    settings = get_settings()
    download_url = None

    if qr_png and (
         settings.is_production
        or settings.api_public_url.startswith("https://")
    ):
        token = create_permit_qr_download_token(
            permit.id,
            user.id,
        )

        download_url = (
            f"{settings.api_public_url.rstrip('/')}/permits/download-image"
            f"?token={quote(token, safe='')}"
        )

    elif qr_png and settings.is_production:
        log.warning(
            "Permit download button omitted for permit %s: "
            "API_PUBLIC_URL must use HTTPS",
            permit.id,
        )

    subject, body, html = booking_confirmation_email(
        name=user.full_name or user.email.split("@")[0],
        reference=permit.reference,
        slot_date=permit.slot_date.isoformat(),
        period=permit.slot_period,
        visitors=permit.visitors,
        has_qr=qr_png is not None,
        is_real=permit.source == "https://services.nusuk.sa/nusuk-svc",
        download_url=download_url,
    )

    try:
        mailer.send_email(
            user.email,
            subject,
            body,
            html,
            inline_png=qr_png,
        )
    except ProviderError as exc:
        log.error(
            "Booking confirmation email failed for permit %s: %s",
            permit.id,
            exc.detail,
        )
        notify(
            db,
            user.id,
            "error",
            "تم الحجز، لكن تعذّر إرسال بريد التأكيد. "
            "يمكنك عرض التصريح من داخل التطبيق.",
        )
        db.commit()


def book_slot(
    db: Session,
    acc: NusukAccount,
    slot: Slot,
    visitors: int,
    watch: Watch | None = None,
) -> Permit:
    token = session_token(db, acc)

    try:
        result = get_provider().book(
            token,
            slot,
            visitors,
        )
    except SessionExpired:
        mark_expired(db, acc)
        raise

    # Extract the QR content actually returned by the booking provider.
    qr_png, qr_text = extract_qr(
        result.document,
        result.content_type,
    )

    if not qr_png:
        log.warning(
            "Booking %s returned without a QR image",
            result.reference,
        )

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

        # Preserve the QR image and payload returned by the provider.
        qr_png=qr_png,
        qr_text=qr_text,
    )

    db.add(permit)
    db.flush()
    _decrement_slot_inventory(db, slot, visitors)

    notify(
        db,
        acc.user_id,
        "booked",
        (
            f"تم الحجز: {slot.date} ({slot.period}) "
            f"- مرجع {result.reference}"
        ),
        {
            "reference": result.reference,
            "date": slot.date.isoformat(),
            "period": slot.period,
            "visitors": visitors,
        },
    )

    db.commit()
    db.refresh(permit)

    if watch is None or watch.email_on_booking:
        _send_booking_email(
            db,
            permit,
            acc,
            permit.qr_png,
        )

    return permit
