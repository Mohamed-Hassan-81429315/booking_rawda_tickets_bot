from datetime import date

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import current_user
from app.db.session import get_db
from app.models import Permit, User, Watch
from app.schemas.nusuk import SlotOut, WatchCreate, WatchOut, WatchUpdate
from app.services import account_service as acc_svc
from app.services.booking_service import apply_slot_inventory
from app.services.errors import NotFound
from app.services.providers import get_provider
from app.services.watch_service import run_locked

router = APIRouter(tags=["watches"])


def _owned(db: Session, user: User, watch_id: int) -> Watch:
    w = db.get(Watch, watch_id)
    if not w or w.user_id != user.id:
        raise NotFound("Watch not found")
    return w


def _out(w: Watch, permit_summary: tuple[int | None, int] | None) -> WatchOut:
    out = WatchOut.model_validate(w)
    out.permit_id, out.permit_count = permit_summary or (None, 0)
    return out


def _permit_summaries(db: Session, ids: list[int]) -> dict[int, tuple[int, int]]:
    if not ids:
        return {}
    rows = db.execute(
        select(Permit.watch_id, func.max(Permit.id), func.count(Permit.id))
        .where(Permit.watch_id.in_(ids))
        .group_by(Permit.watch_id)
    ).all()
    return {watch_id: (permit_id, count) for watch_id, permit_id, count in rows}


@router.get("/watches", response_model=list[WatchOut])
def list_watches(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Watch).where(Watch.user_id == user.id).order_by(Watch.id.desc())).all()
    permits = _permit_summaries(db, [w.id for w in rows])
    return [_out(w, permits.get(w.id)) for w in rows]


@router.post("/watches", response_model=WatchOut, status_code=201)
def create_watch(
    body: WatchCreate, background: BackgroundTasks, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    acc_svc.get_owned_account(db, user.id, body.account_id)
    w = Watch(user_id=user.id, **body.model_dump())
    db.add(w)
    db.commit()
    background.add_task(run_locked, w.id)  # first check right away, without waiting for the scheduler
    return _out(w, None)


@router.patch("/watches/{watch_id}", response_model=WatchOut)
def update_watch(
    watch_id: int,
    body: WatchUpdate,
    background: BackgroundTasks,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    w = _owned(db, user, watch_id)
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(w, k, v)
    db.commit()
    if w.is_active:
        background.add_task(run_locked, w.id)
    return _out(w, _permit_summaries(db, [w.id]).get(w.id))


@router.post("/watches/{watch_id}/check", response_model=WatchOut)
def check_now(watch_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Run one check immediately (and auto-book if enabled). Works even if the Celery worker is not running."""
    w = _owned(db, user, watch_id)
    if not w.is_active:
        raise HTTPException(409, "المراقبة متوقفة. فعّلها أولًا.")
    if not run_locked(w.id):
        raise HTTPException(409, "جارٍ فحص هذه المراقبة الآن، حاول بعد لحظات.")
    db.expire_all()
    w = _owned(db, user, watch_id)
    return _out(w, _permit_summaries(db, [w.id]).get(w.id))


@router.delete("/watches/{watch_id}", status_code=204)
def delete_watch(watch_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(_owned(db, user, watch_id))
    db.commit()
    return Response(status_code=204)


@router.get("/slots", response_model=list[SlotOut])
def live_slots(
    account_id: int,
    date_from: date,
    date_to: date,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    acc = acc_svc.get_owned_account(db, user.id, account_id)
    token = acc_svc.session_token(db, acc)
    slots = apply_slot_inventory(db, get_provider().list_slots(token, date_from, date_to))
    db.commit()
    return [
        SlotOut(id=s.id, date=s.date, period=s.period, capacity_left=s.capacity_left)
        for s in slots
        if s.capacity_left > 0
    ]
