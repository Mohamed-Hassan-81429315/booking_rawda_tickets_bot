import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from app.core.config import get_settings
from app.services.errors import ProviderError

log = logging.getLogger(__name__)


def smtp_configured() -> bool:
    s = get_settings()
    return bool(s.mail_host and s.mail_from_address)


def explain(exc: Exception) -> str:
    """Human-readable cause for the most common SMTP failures (never includes secrets)."""
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        return "فشل تسجيل الدخول إلى خادم البريد. تحقق من MAIL_USERNAME وكلمة مرور التطبيق MAIL_PASSWORD."
    if isinstance(exc, smtplib.SMTPRecipientsRefused):
        return "رفض خادم البريد عنوان المستلم."
    if isinstance(exc, smtplib.SMTPSenderRefused):
        return "رفض خادم البريد عنوان المرسل. تحقق من MAIL_FROM_ADDRESS."
    if isinstance(exc, smtplib.SMTPConnectError):
        return "تعذّر الاتصال بخادم البريد. تحقق من MAIL_HOST وMAIL_PORT والاتصال بالإنترنت."
    if isinstance(exc, smtplib.SMTPException):
        return "تعذّر إرسال البريد. تحقق من إعدادات SMTP."
    return "تعذّر الاتصال بخادم البريد. تحقق من MAIL_HOST وMAIL_PORT والاتصال بالإنترنت."


def send_email(
    to: str,
    subject: str,
    body: str,
    html: str | None = None,
    inline_png: bytes | None = None,
) -> None:
    s = get_settings()
    name = s.mail_from_name if "${" not in s.mail_from_name else "Nusuk Rawdah"
    msg = EmailMessage()
    msg["From"] = formataddr((name, s.mail_from_address))
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    if html:
        msg.add_alternative(html, subtype="html")
        if inline_png:
            msg.get_payload()[-1].add_related(
                inline_png,
                maintype="image",
                subtype="png",
                cid="<permit-qr>",
            )
            msg.add_attachment(
                inline_png,
                maintype="image",
                subtype="png",
                filename="permit-qr.png",
            )
    try:
        if s.mail_port == 465:
            smtp = smtplib.SMTP_SSL(s.mail_host, s.mail_port, timeout=15, context=ssl.create_default_context())
        else:
            smtp = smtplib.SMTP(s.mail_host, s.mail_port, timeout=15)
        with smtp:
            if s.mail_port != 465:
                smtp.starttls(context=ssl.create_default_context())
            if s.mail_username:
                smtp.login(s.mail_username, s.mail_password)
            smtp.send_message(msg)
    except (smtplib.SMTPException, OSError) as exc:
        log.error("SMTP send to %s failed: %s: %s", to, exc.__class__.__name__, exc)
        raise ProviderError(explain(exc)) from exc
    log.info("email sent to %s (%s)", to, subject)
