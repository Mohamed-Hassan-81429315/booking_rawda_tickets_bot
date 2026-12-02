import logging
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models import User
from app.services import mailer
from app.services.email_templates import reset_otp_email
from app.services.errors import InvalidOtp, ProviderError
from app.services.otp_store import digest, get_store

log = logging.getLogger(__name__)


def _key(email: str) -> str:
    return f"reset:{email}"


def request_reset(db: Session, email: str) -> None:
    """Email a one-time code. Silent for unknown emails and during the resend cooldown."""
    s = get_settings()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not user.is_active:
        log.info("password reset requested for an unknown or inactive email: no mail sent")
        return
    key = _key(email)
    store = get_store()
    if not store.cooldown(key, s.reset_resend_seconds):
        log.info("password reset for %s ignored: a code was sent less than %ss ago", email, s.reset_resend_seconds)
        return
    code = f"{secrets.randbelow(10**6):06d}"
    store.put(key, digest(key, code), s.reset_otp_ttl_seconds)
    minutes = s.reset_otp_ttl_seconds // 60
    if mailer.smtp_configured():
        try:
            subject, text, html = reset_otp_email(user.full_name or email.split("@")[0], email, code, minutes)
            mailer.send_email(email, subject, text, html)
        except ProviderError:
            log.error("password reset email could not be sent")
            if not s.is_production:
                raise  # in development show the real cause instead of pretending it worked
    elif s.is_production:
        log.error("SMTP not configured; password reset code not delivered")
    else:
        log.warning("SMTP not configured; dev reset code for %s is %s", email, code)


def reset_password(db: Session, email: str, otp: str, new_password: str) -> None:
    user = db.scalar(select(User).where(User.email == email))
    key = _key(email)
    if not user or not get_store().verify(key, digest(key, otp)):
        raise InvalidOtp()
    user.password_hash = hash_password(new_password)
    db.commit()
