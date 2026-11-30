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


def send_email(to: str, subject: str, body: str, html: str | None = None) -> None:
    s = get_settings()
    name = s.mail_from_name if "${" not in s.mail_from_name else "Nusuk Rawdah"
    msg = EmailMessage()
    msg["From"] = formataddr((name, s.mail_from_address))
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    if html:
        msg.add_alternative(html, subtype="html")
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
        log.error("SMTP send failed: %s", exc.__class__.__name__)
        raise ProviderError("تعذّر إرسال البريد. تحقق من إعدادات SMTP.") from exc
