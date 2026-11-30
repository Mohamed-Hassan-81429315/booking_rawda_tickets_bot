from datetime import date

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import current_user
from app.db.session import get_db
from app.models import User, Watch
from app.schemas.nusuk import SlotOut, WatchCreate, WatchOut, WatchUpdate
from app.services import account_service as acc_svc
from app.services.errors import NotFound
from app.services.providers import get_provider

router = APIRouter(tags=["watches"])


def _owned(db: Session, user: User, watch_id: int) -> Watch:
    w = db.get(Watch, watch_id)
    if not w or w.user_id != user.id:
        raise NotFound("Watch not found")
    return w


@router.get("/watches", response_model=list[WatchOut])
def list_watches(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Watch).where(Watch.user_id == user.id).order_by(Watch.id.desc())).all()


@router.post("/watches", response_model=WatchOut, status_code=201)
def create_watch(body: WatchCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    acc_svc.get_owned_account(db, user.id, body.account_id)
    w = Watch(user_id=user.id, **body.model_dump())
    db.add(w)
    db.commit()
    return w


@router.patch("/watches/{watch_id}", response_model=WatchOut)
def update_watch(watch_id: int, body: WatchUpdate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    w = _owned(db, user, watch_id)
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(w, k, v)
    db.commit()
    return w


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
    slots = get_provider().list_slots(token, date_from, date_to)
    return [SlotOut(id=s.id, date=s.date, period=s.period, capacity_left=s.capacity_left) for s in slots]
