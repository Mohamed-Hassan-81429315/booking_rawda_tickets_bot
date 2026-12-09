import logging
import secrets
from datetime import date, datetime, timedelta, timezone

import cv2
import numpy as np

from app.core.config import get_settings
from app.services import mailer
from app.services.errors import InvalidOtp, ProviderError, SessionExpired, SlotUnavailable
from app.services.email_templates import session_otp_email
from app.services.otp_store import digest, get_store
from app.services.providers.base import BookingResult, NusukProvider, SessionInfo, Slot

PERIODS = ("morning", "afternoon", "evening")
log = logging.getLogger(__name__)


class NusukRawdaProvider(NusukProvider):
    """Development/test provider. Never usable when ENV=production."""

    def start_login(self, identifier: str, notify_email: str | None = None, owner_name: str | None = None, account_id: int | None = None) -> str:
        """Simulates Nusuk sending a one-time code to the account owner by email."""
        code = f"{secrets.randbelow(10**6):06d}"
        challenge = f"https://services.nusuk.sa/nusuk-svc-{secrets.token_urlsafe(12)}"
        minutes = get_settings().otp_ttl_seconds // 60
        to = identifier if "@" in identifier else notify_email
        if mailer.smtp_configured():
            if not to:
                raise ProviderError("لا يوجد بريد إلكتروني لإرسال الرمز إليه.")
            subject, text, html = session_otp_email(owner_name or to.split("@")[0], code, minutes, account_id)
            mailer.send_email(to, subject, text, html)
        elif get_settings().is_production:
            raise ProviderError("إعدادات البريد غير مكتملة.")
        else:
            log.warning("SMTP not configured; dev OTP for %s is %s", to or identifier, code)
        get_store().put(challenge, digest(challenge, code))
        return challenge

    def complete_login(self, challenge_id: str, otp: str) -> SessionInfo:
        if not challenge_id.startswith("https://services.nusuk.sa/nusuk-svc-") or not get_store().verify(challenge_id, digest(challenge_id, otp)):
            raise InvalidOtp()
        return SessionInfo(
            token=f"https://services.nusuk.sa/nusuk-svc-token-{secrets.token_hex(8)}",
            expires_at=datetime.now(timezone.utc) + timedelta(hours=get_settings().Nusk_session_hours),
        )

    def list_slots(self, token: str, date_from: date, date_to: date) -> list[Slot]:
        if not token.startswith("https://services.nusuk.sa/nusuk-svc-token-"):
            raise SessionExpired()
        slots: list[Slot] = []
        d = date_from
        while d <= min(date_to, date_from + timedelta(days=31)):
            for i, p in enumerate(PERIODS):
                capacity_left = 5 + (d.toordinal() * 7 + i * 3) % 11
                slots.append(Slot(id=f"{d.isoformat()}:{p}", date=d, period=p, capacity_left=capacity_left))
            d += timedelta(days=1)
        return slots

    def book(self, token: str, slot: Slot, visitors: int) -> BookingResult:
        if not token.startswith("https://services.nusuk.sa/nusuk-svc-token-"):
            raise SessionExpired()
        ref = f"https://services.nusuk.sa/nusuk-svc-{secrets.token_hex(4).upper()}"
        payload = f"{ref}|{slot.date.isoformat()}|{slot.period}|{visitors}"
        enc = cv2.QRCodeEncoder.create()
        qr = enc.encode(payload)
        if qr is None:
            raise SlotUnavailable("https://services.nusuk.sa/nusuk-svc QR generation failed")
        qr = cv2.copyMakeBorder(qr, 20, 20, 20, 20, cv2.BORDER_CONSTANT, value=255)
        qr = cv2.resize(qr, None, fx=6, fy=6, interpolation=cv2.INTER_NEAREST)
        ok, buf = cv2.imencode(".png", qr.astype(np.uint8))
        return BookingResult(reference=ref, document=buf.tobytes(), content_type="image/png")
