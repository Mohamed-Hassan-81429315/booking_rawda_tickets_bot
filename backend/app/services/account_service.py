from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import decrypt, encrypt
from app.models import NusukAccount, User, Watch
from app.services.errors import NotFound, OtpResendCooldown, SessionExpired
from app.services.otp_store import get_store
from app.services.providers import get_provider


def get_owned_account(db: Session, user_id: int, account_id: int) -> NusukAccount:
    acc = db.get(NusukAccount, account_id)
    if not acc or acc.user_id != user_id:
        raise NotFound("Account not found")
    return acc


def start_login(db: Session, acc: NusukAccount) -> None:
    if not get_store().cooldown(f"account-login:{acc.id}", get_settings().reset_resend_seconds):
        raise OtpResendCooldown()
    owner = db.get(User, acc.user_id)
    acc.pending_challenge = get_provider().start_login(
        acc.identifier, owner.email if owner else None, (owner.full_name if owner else None), acc.id
    )
    db.commit()


def verify_login(db: Session, acc: NusukAccount, otp: str) -> list[int]:
    """Returns the ids of watches that were paused by the expired session and are active again."""
    from app.services.errors import InvalidOtp

    if not acc.pending_challenge:
        raise InvalidOtp("Request an OTP first")
    info = get_provider().complete_login(acc.pending_challenge, otp)
    acc.session_enc = encrypt(info.token)
    acc.session_expires_at = info.expires_at
    acc.status = "active"
    acc.pending_challenge = None
    paused = db.scalars(
        select(Watch).where(Watch.account_id == acc.id, Watch.is_active.is_(False), Watch.last_error == "session_expired")
    ).all()
    for w in paused:
        w.is_active = True
        w.last_error = None
    db.commit()
    get_store().clear_cooldown(f"account-login:{acc.id}")
    return [w.id for w in paused]


def session_token(db: Session, acc: NusukAccount) -> str:
    """Return the decrypted token or mark the account expired and raise."""
    token = decrypt(acc.session_enc) if acc.session_enc else None
    exp = acc.session_expires_at
    if exp is not None and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if not token or (exp and exp <= datetime.now(timezone.utc)):
        mark_expired(db, acc)
        raise SessionExpired()
    return token


def mark_expired(db: Session, acc: NusukAccount) -> None:
    acc.status = "expired"
    acc.session_enc = None
    db.commit()
