from fastapi import APIRouter, BackgroundTasks, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import current_user
from app.db.session import get_db
from app.models import NusukAccount, User
from app.schemas.nusuk import AccountCreate, AccountOut, OtpVerify
from app.services import account_service as svc
from app.services.watch_service import run_locked

router = APIRouter(prefix="/accounts", tags=["accounts"])


@router.get("", response_model=list[AccountOut])
def list_accounts(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return db.scalars(select(NusukAccount).where(NusukAccount.user_id == user.id).order_by(NusukAccount.id)).all()


@router.post("", response_model=AccountOut, status_code=201)
def create_account(body: AccountCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    acc = NusukAccount(user_id=user.id, label=body.label, identifier=body.identifier)
    db.add(acc)
    db.commit()
    return acc


@router.delete("/{account_id}", status_code=204)
def delete_account(account_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(svc.get_owned_account(db, user.id, account_id))
    db.commit()
    return Response(status_code=204)


@router.post("/{account_id}/login/start", status_code=202)
def login_start(account_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    svc.start_login(db, svc.get_owned_account(db, user.id, account_id))
    return {"detail": "OTP requested. Enter the code sent to the account owner."}


@router.post("/{account_id}/login/verify", response_model=AccountOut)
def login_verify(
    account_id: int,
    body: OtpVerify,
    background: BackgroundTasks,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    acc = svc.get_owned_account(db, user.id, account_id)
    for watch_id in svc.verify_login(db, acc, body.otp):
        background.add_task(run_locked, watch_id)  # resume paused watches and check right away
    return acc
