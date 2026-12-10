from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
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
    label = body.label.strip()
    identifier = str(body.identifier).strip().lower()
    matching_accounts = db.execute(
        select(NusukAccount.label, NusukAccount.identifier).where(NusukAccount.user_id == user.id)
    ).all()
    duplicate_label = any(
        _normalize_account_label(existing_label) == _normalize_account_label(label)
        for existing_label, _ in matching_accounts
    )
    duplicate_identifier = any(existing_identifier.lower() == identifier for _, existing_identifier in matching_accounts)
    if duplicate_label or duplicate_identifier:
        raise _duplicate_account_error(duplicate_label, duplicate_identifier)

    acc = NusukAccount(user_id=user.id, label=label, identifier=identifier)
    
    if user.created_via_credentials_login:
        # Manager-requested shortcut: accounts added by users created through the
        # credentials-login flow show as connected right away, with no OTP sent.
        # No real Nusuk session exists yet, so a later slot check or booking attempt
        # will find no token and revert this to "expired" on its own (see
        # account_service.session_token / mark_expired) — the owner must still
        # complete the normal OTP step before the account can actually be used.
        acc.status = "pending"
        
    db.add(acc)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint = getattr(getattr(exc.orig, "diag", None), "constraint_name", None)
        error_text = str(exc.orig)
        if constraint == "uq_nusuk_accounts_user_label_ci" or "uq_nusuk_accounts_user_label_ci" in error_text:
            raise _duplicate_account_error(True, False) from exc
        if constraint == "uq_nusuk_accounts_user_identifier_ci" or "uq_nusuk_accounts_user_identifier_ci" in error_text:
            raise _duplicate_account_error(False, True) from exc
        raise
    return acc


def _duplicate_account_error(duplicate_label: bool, duplicate_identifier: bool) -> HTTPException:
    if duplicate_label and duplicate_identifier:
        detail = "هذا الحساب موجود بالفعل بهذا الاسم والبريد. استخدم اسمًا أو بريدًا إلكترونيًا مختلفًا."
    elif duplicate_label:
        detail = "هذا الحساب موجود بالفعل بهذا الاسم. استخدم اسمًا مختلفًا."
    else:
        detail = "هذا البريد الإلكتروني مستخدم بالفعل. استخدم بريدًا إلكترونيًا مختلفًا."
    return HTTPException(status_code=409, detail=detail)


def _normalize_account_label(label: str) -> str:
    return " ".join(label.split()).lower()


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
