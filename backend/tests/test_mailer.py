import pytest

from app.services import mailer
from app.services.errors import ProviderError
from app.services.mailer import send_email as real_send_email


class FakeSMTP:
    instances: list["FakeSMTP"] = []

    def __init__(self, host, port, timeout=None):
        self.host, self.port, self.calls = host, port, []
        FakeSMTP.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def starttls(self, context=None):
        self.calls.append("starttls")

    def login(self, user, password):
        self.calls.append(("login", user, password))

    def send_message(self, msg):
        self.calls.append(("send", msg["To"], msg["Subject"]))
        self.last_message = msg


def test_smtp_uses_starttls_login_then_sends(monkeypatch):
    FakeSMTP.instances.clear()
    monkeypatch.setattr(mailer.smtplib, "SMTP", FakeSMTP)
    real_send_email("to@x.com", "موضوع", "نص")
    smtp = FakeSMTP.instances[0]
    assert (smtp.host, smtp.port) == ("smtp.test", 587)
    assert smtp.calls[0] == "starttls"
    assert smtp.calls[1] == ("login", "bot@test.dev", "app-password")
    assert smtp.calls[2][:2] == ("send", "to@x.com")


def test_smtp_failure_becomes_provider_error(monkeypatch):
    def boom(*a, **k):
        raise OSError("down")

    monkeypatch.setattr(mailer.smtplib, "SMTP", boom)
    with pytest.raises(ProviderError):
        real_send_email("to@x.com", "s", "b")


def test_html_alternative_is_attached(monkeypatch):
    FakeSMTP.instances.clear()
    monkeypatch.setattr(mailer.smtplib, "SMTP", FakeSMTP)
    real_send_email("to@x.com", "s", "plain body", "<p>html body</p>")
    msg = FakeSMTP.instances[0].last_message
    assert msg.is_multipart()
    assert {p.get_content_type() for p in msg.iter_parts()} == {"text/plain", "text/html"}


def test_inline_qr_is_related_to_html_alternative(monkeypatch):
    FakeSMTP.instances.clear()
    monkeypatch.setattr(mailer.smtplib, "SMTP", FakeSMTP)
    real_send_email("to@x.com", "s", "plain body", '<img src="cid:permit-qr">', inline_png=b"\x89PNG")

    msg = FakeSMTP.instances[0].last_message
    image = next(part for part in msg.walk() if part.get_content_type() == "image/png")
    assert image["Content-ID"] == "<permit-qr>"
    assert image.get_content_disposition() == "inline"
    attachment = next(part for part in msg.iter_attachments() if part.get_content_type() == "image/png")
    assert attachment.get_filename() == "permit-qr.png"
    assert attachment.get_content_disposition() == "attachment"


@pytest.mark.parametrize(
    "boom, expected",
    [
        (mailer.smtplib.SMTPAuthenticationError(535, b"bad credentials"), "تسجيل الدخول"),
        (mailer.smtplib.SMTPRecipientsRefused({"a@b.c": (550, b"no")}), "المستلم"),
        (mailer.smtplib.SMTPSenderRefused(553, b"no", "x@y.z"), "المرسل"),
        (OSError("network down"), "الاتصال"),
    ],
)
def test_smtp_failures_get_a_clear_reason(monkeypatch, boom, expected):
    class Failing(FakeSMTP):
        def login(self, user, password):
            raise boom

        def send_message(self, msg):
            raise boom

    monkeypatch.setattr(mailer.smtplib, "SMTP", Failing)
    with pytest.raises(ProviderError) as e:
        real_send_email("to@x.com", "s", "b")
    assert expected in e.value.detail
