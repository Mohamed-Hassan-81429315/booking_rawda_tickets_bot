"""Send a test email with the settings from backend/.env and explain any failure.

Run from backend/ with the virtualenv active:
    python -m scripts.check_email                 # sends to MAIL_USERNAME (yourself)
    python -m scripts.check_email someone@x.com   # sends to another address
"""
import socket
import sys

from app.core.config import get_settings
from app.services import mailer
from app.services.email_templates import session_otp_email
from app.services.errors import ProviderError


def main() -> int:
    s = get_settings()
    to = sys.argv[1] if len(sys.argv) > 1 else (s.mail_username or s.mail_from_address)
    print("Email settings read from backend/.env")
    print(f"  MAIL_HOST          = {s.mail_host or '(empty)'}")
    print(f"  MAIL_PORT          = {s.mail_port}")
    print(f"  MAIL_USERNAME      = {s.mail_username or '(empty)'}")
    print(f"  MAIL_PASSWORD      = {'*' * 4} ({len(s.mail_password)} characters)" if s.mail_password else "  MAIL_PASSWORD      = (empty)")
    print(f"  MAIL_FROM_ADDRESS  = {s.mail_from_address or '(empty)'}")
    print(f"  recipient          = {to}\n")

    if not mailer.smtp_configured():
        print("FAIL: MAIL_HOST or MAIL_FROM_ADDRESS is empty, so the app does not send email at all.")
        print("      Fill them in backend/.env, then restart uvicorn (it reads .env only at startup).")
        return 1
    if " " in s.mail_password:
        print("NOTE: MAIL_PASSWORD contains spaces. Gmail app passwords must be pasted without spaces.\n")

    print(f"1/3 Looking up {s.mail_host} ...", end=" ")
    try:
        socket.getaddrinfo(s.mail_host, s.mail_port)
        print("ok")
    except OSError as exc:
        print(f"FAIL ({exc})\n      No internet/DNS, or MAIL_HOST is misspelled.")
        return 1

    print(f"2/3 Connecting to port {s.mail_port} ...", end=" ")
    try:
        socket.create_connection((s.mail_host, s.mail_port), timeout=10).close()
        print("ok")
    except OSError as exc:
        print(f"FAIL ({exc})\n      The port is blocked by a firewall/network, or MAIL_PORT is wrong (Gmail: 587).")
        return 1

    print("3/3 Logging in and sending ...", end=" ")
    subject, text, html = session_otp_email("اختبار", "123456", 5)
    try:
        mailer.send_email(to, "[اختبار] " + subject, text, html)
    except ProviderError as exc:
        print("FAIL")
        print(f"      {exc.detail}")
        if exc.__cause__ is not None:
            print(f"      Server said: {exc.__cause__}")
        return 1
    print("ok\n")
    print(f"SUCCESS: a test email was handed to the mail server for {to}.")
    print("If it is not in the inbox within a minute, look in Spam/Promotions.")
    print("If this works but the app still sends nothing, restart uvicorn so it reloads backend/.env.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
