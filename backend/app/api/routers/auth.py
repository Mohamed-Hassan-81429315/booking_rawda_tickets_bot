import secrets
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import current_user
from app.core.config import get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models import User
from app.services import password_reset_service as reset_svc

from app.schemas.auth import (
    Credentials,
    ForgotPasswordIn,
    GuestSessionIn,
    MessageOut,
    RegisterIn,
    ResetPasswordIn,
    TokenOut,
    UserOut,
)
from app.schemas.auth import Credentials, ForgotPasswordIn, MessageOut, RegisterIn, ResetPasswordIn, TokenOut, UserOut, VerifyCredentialsIn

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut, status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db)):
    if not get_settings().allow_registration:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Registration is disabled")
    email = body.email.lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    user = User(email=email, full_name=body.full_name.strip() if body.full_name else None, password_hash=hash_password(body.password))
    db.add(user)
    db.commit()
    return TokenOut(access_token=create_access_token(user.id))


@router.post("/guest", response_model=TokenOut, status_code=201)
def create_guest_session(body: GuestSessionIn, db: Session = Depends(get_db)):
    if not get_settings().allow_registration:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Registration is disabled")
    user = User(
        email=f"guest-{uuid4().hex}@example.com",
        full_name=body.full_name,
        password_hash=hash_password(secrets.token_urlsafe(32)),
    )
    db.add(user)
    db.commit()
    return TokenOut(access_token=create_access_token(user.id))


@router.post("/login", response_model=TokenOut)
def login(body: Credentials, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    return TokenOut(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@router.post("/verify-credentials", response_model=UserOut)
def verify_credentials(body: VerifyCredentialsIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    # Reached only after the credentials (passport/visa) form passed; the document data is not stored.
    changed = False
    if not user.is_verified:
        user.is_verified = True
        changed = True
    if not user.created_via_credentials_login:
        # Manager-requested: Nusuk accounts this user adds afterward start "active" (see
        # app/api/routers/accounts.py create_account) instead of pending OTP.
        user.created_via_credentials_login = True
        changed = True
    if changed:
        db.commit()
        db.refresh(user)
    return user


@router.post("/forgot-password", response_model=MessageOut, status_code=202)
def forgot_password(body: ForgotPasswordIn, db: Session = Depends(get_db)):
    reset_svc.request_reset(db, body.email.lower())
    # Same answer whether or not the email exists, so accounts cannot be enumerated.
    return MessageOut(detail="إن كان البريد مسجلًا لدينا فقد أرسلنا إليه رمز التحقق.")


@router.post("/reset-password", response_model=MessageOut)
def reset_password(body: ResetPasswordIn, db: Session = Depends(get_db)):
    reset_svc.reset_password(db, body.email.lower(), body.otp, body.new_password)
    return MessageOut(detail="تم تحديث كلمة المرور. يمكنك تسجيل الدخول الآن.")