from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import current_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models import NusukAccount, User
from app.schemas.nusuk import AccountCreate, AccountOut, OtpVerify
from app.services import account_service as svc
from app.services import mailer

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
    # "log" = development fallback: SMTP is not configured, so the code was only printed in the server log.
    delivery = "sent" if (get_settings().provider != "mock" or mailer.smtp_configured()) else "log"
    return {"detail": "OTP requested. Enter the code sent to the account owner.", "delivery": delivery}


@router.post("/{account_id}/login/verify", response_model=AccountOut)
def login_verify(account_id: int, body: OtpVerify, user: User = Depends(current_user), db: Session = Depends(get_db)):
    acc = svc.get_owned_account(db, user.id, account_id)
    svc.verify_login(db, acc, body.otp)
    return acc
