
import base64

from fastapi import APIRouter, Depends, Response
from fastapi.responses import JSONResponse
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.api.deps import current_user
from app.core.security import decode_permit_qr_download_token
from app.db.session import get_db
from app.models import Notification, NusukAccount, Permit, User
from app.schemas.nusuk import BookRequest, NotificationOut, PermitOut
from app.services import account_service as acc_svc
from app.services.booking_service import apply_Nusk_reservations, book_slot
from app.services.errors import NotFound, SlotUnavailable
from app.services.permit_card import render_permit_card, safe_permit_filename
from app.services.providers import get_provider

router = APIRouter(tags=["permits"])


def _out(p: Permit) -> PermitOut:
    return PermitOut(
        id=p.id,
        account_id=p.account_id,
        reference=p.reference,
        slot_date=p.slot_date,
        slot_period=p.slot_period,
        visitors=p.visitors,
        status=p.status,
        source=p.source,
        has_qr=p.qr_png is not None,
        qr_text=p.qr_text,
        created_at=p.created_at,
    )


@router.get("/permits", response_model=list[PermitOut])
def list_permits(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Permit)
        .where(Permit.user_id == user.id)
        .order_by(Permit.id.desc())
    ).all()

    return [_out(p) for p in rows]


@router.post("/permits/book", response_model=PermitOut, status_code=201)
def book(
    body: BookRequest,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    acc = acc_svc.get_owned_account(db, user.id, body.account_id)
    token = acc_svc.session_token(db, acc)

    slots = apply_Nusk_reservations(
        db,
        get_provider().list_slots(token, body.date, body.date),
    )

    slot = next(
        (
            s
            for s in slots
            if s.id == body.slot_id
            and s.date == body.date
            and s.period == body.period
        ),
        None,
    )

    if not slot or slot.capacity_left < body.visitors:
        raise SlotUnavailable()

    permit = book_slot(db, acc, slot, body.visitors)
    return _out(permit)


@router.get("/permits/{permit_id}/qr")
def permit_qr(
    permit_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    permit = db.get(Permit, permit_id)

    if (
        not permit
        or permit.user_id != user.id
        or not permit.qr_png
    ):
        raise NotFound("QR not found")

    return Response(
        permit.qr_png,
        media_type="image/png",
        headers={"Cache-Control": "private, no-store"},
    )


@router.get("/permits/download")
def permit_download_data(
    token: str,
    db: Session = Depends(get_db),
):
    claims = decode_permit_qr_download_token(token)

    if claims is None:
        raise NotFound("QR not found")

    user_id, permit_id = claims
    permit = db.get(Permit, permit_id)

    if (
        not permit
        or permit.user_id != user_id
        or not permit.qr_png
    ):
        raise NotFound("QR not found")

    account = db.get(NusukAccount, permit.account_id)

    if not account:
        raise NotFound("Permit not found")

    return JSONResponse(
        {
            "name": account.label,
            "reference": permit.reference,
            "slot_date": permit.slot_date.isoformat(),
            "slot_period": permit.slot_period,
            "visitors": permit.visitors,
            "source": permit.source,
            "qr_text": permit.qr_text,
            "qr_base64": base64.b64encode(
                permit.qr_png
            ).decode("ascii"),
        },
        headers={"Cache-Control": "private, no-store"},
    )


@router.get("/permits/download-image")
def download_permit_image(
    token: str,
    db: Session = Depends(get_db),
):
    claims = decode_permit_qr_download_token(token)

    if claims is None:
        raise NotFound("Permit not found or download link expired")

    user_id, permit_id = claims
    permit = db.get(Permit, permit_id)

    if (
        not permit
        or permit.user_id != user_id
        or not permit.qr_png
    ):
        raise NotFound("Permit not found")

    user = db.get(User, user_id)

    if not user:
        raise NotFound("Permit not found")

    image = render_permit_card(
        name=user.full_name or user.email.split("@")[0],
        reference=permit.reference,
        slot_date=permit.slot_date,
        period=permit.slot_period,
        visitors=permit.visitors,
        qr_png=permit.qr_png,
        source=permit.source,
    )

    return Response(
        image,
        media_type="image/png",
        headers={
            "Cache-Control": "private, no-store",
            "Content-Disposition": (
                f'attachment; filename="{safe_permit_filename(permit.reference)}"'
            ),
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get(
    "/notifications",
    response_model=list[NotificationOut],
)
def list_notifications(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    return db.scalars(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(Notification.id.desc())
        .limit(50)
    ).all()


@router.post(
    "/notifications/{notification_id}/read",
    status_code=204,
)
def read_one(
    notification_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    notification = db.get(Notification, notification_id)

    if not notification or notification.user_id != user.id:
        raise NotFound("Notification not found")

    notification.is_read = True
    db.commit()

    return Response(status_code=204)


@router.post("/notifications/read-all", status_code=204)
def read_all(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    notifications = db.scalars(
        select(Notification).where(
            Notification.user_id == user.id,
            Notification.is_read.is_(False),
        )
    )

    for notification in notifications:
        notification.is_read = True

    db.commit()

    return Response(status_code=204)


@router.delete("/notifications", status_code=204)
def delete_all_notifications(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    db.execute(delete(Notification).where(Notification.user_id == user.id))
    db.commit()
    return Response(status_code=204)
