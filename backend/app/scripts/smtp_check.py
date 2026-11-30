"""python -m app.scripts.smtp_check you@example.com  (run from backend/)"""
import smtplib, ssl, sys
from app.core.config import get_settings

s = get_settings()
to = sys.argv[1] if len(sys.argv) > 1 else s.mail_from_address
pw = s.mail_password.replace(" ", "")
print(f"host={s.mail_host!r} port={s.mail_port} user={s.mail_username!r} from={s.mail_from_address!r} pw_len={len(pw)} to={to!r}")
if not (s.mail_host and s.mail_from_address):
    sys.exit("MAIL_* not loaded: run from backend/ where .env lives")
try:
    ctx = ssl.create_default_context()
    smtp = smtplib.SMTP_SSL(s.mail_host, s.mail_port, timeout=20, context=ctx) if s.mail_port == 465 else smtplib.SMTP(s.mail_host, s.mail_port, timeout=20)
    with smtp:
        if s.mail_port != 465:
            smtp.starttls(context=ctx)
        smtp.login(s.mail_username, pw)
        smtp.sendmail(s.mail_from_address, [to], f"From: {s.mail_from_address}\r\nTo: {to}\r\nSubject: SMTP test\r\n\r\nSMTP works.")
    print("SENT OK")
except Exception as e:
    sys.exit(f"FAILED: {e.__class__.__name__}: {e}")
