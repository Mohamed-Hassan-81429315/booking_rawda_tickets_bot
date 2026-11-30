import logging
import re
from pathlib import Path
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid

from app.core.config import get_settings
from app.services.errors import ProviderError

log = logging.getLogger(__name__)


_ASSETS = Path(__file__).resolve().parent.parent / "assets" / "email"


def _attach_inline(msg: EmailMessage, html: str) -> None:
    """Embed every cid:name image used by the html (assets/email/name.jpg|png) as an inline part."""
    part = msg.get_payload()[-1]
    for name in dict.fromkeys(re.findall(r"cid:([a-z_]+)", html)):
        for ext, sub in (("jpg", "jpeg"), ("png", "png")):
            f = _ASSETS / f"{name}.{ext}"
            if f.exists():
                part.add_related(f.read_bytes(), "image", sub, cid=f"<{name}>")
                break


def smtp_configured() -> bool:
    s = get_settings()
    return bool(s.mail_host and s.mail_from_address)


def send_email(to: str, subject: str, body: str, html: str | None = None) -> None:
    s = get_settings()
    password = s.mail_password.replace(" ", "")
    name = s.mail_from_name if "${" not in s.mail_from_name else "Booking Rawda Tickets"
    msg = EmailMessage()
    msg["From"] = formataddr((name, s.mail_from_address))
    msg["To"] = to
    msg["Subject"] = subject
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain=s.mail_from_address.split("@")[-1])
    msg["Reply-To"] = s.mail_from_address
    msg["Auto-Submitted"] = "auto-generated"
    msg["X-Auto-Response-Suppress"] = "All"
    msg.set_content(body)
    if html:
        msg.add_alternative(html, subtype="html")
        _attach_inline(msg, html)
    try:
        if s.mail_port == 465:
            smtp = smtplib.SMTP_SSL(s.mail_host, s.mail_port, timeout=15, context=ssl.create_default_context())
        else:
            smtp = smtplib.SMTP(s.mail_host, s.mail_port, timeout=15)
        with smtp:
            if s.mail_port != 465:
                smtp.starttls(context=ssl.create_default_context())
            if s.mail_username:
                smtp.login(s.mail_username, password)
            smtp.send_message(msg)
    except (smtplib.SMTPException, OSError) as exc:
        log.error("SMTP send failed to=%s host=%s:%s user=%s -> %s: %s", to, s.mail_host, s.mail_port, s.mail_username, exc.__class__.__name__, exc)
        raise ProviderError("تعذّر إرسال البريد. تحقق من إعدادات SMTP.") from exc
