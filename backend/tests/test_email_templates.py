import inspect

import pytest

from app.core.config import get_settings
from app.services import email_templates as t

FORBIDDEN = ("<a ", "href=", "<button", "http://", "https://", "mailto:")

FACTORIES = {
    "session": lambda: t.session_otp_email("محمد", "123456", 5, 7),
    "reset": lambda: t.reset_otp_email("محمد", "a@x.com", "654321", 10),
    "booking_qr": lambda: t.booking_confirmation_email(
        name="محمد", reference="REF-1", slot_date="2026-12-10", period="morning", visitors=2,
        has_qr=True, is_real=False, download_url="https://example.com/qr.png",
    ),
    "booking_no_qr": lambda: t.booking_confirmation_email(
        name="محمد", reference="REF-2", slot_date="2026-12-10", period="evening", visitors=1, has_qr=False, is_real=True,
    ),
    "slots": lambda: t.slot_availability_email(
        name="محمد", slots=[("2026-12-10", "morning", 4), ("2026-12-11", "evening", 2)],
        action_url="https://example.com/dashboard",
    ),
}


@pytest.mark.parametrize("name", list(FACTORIES))
def test_with_buttons_switched_off_no_email_contains_a_button_or_a_link(name, monkeypatch):
    monkeypatch.setattr(get_settings(), "email_buttons", False)
    _, text, html = FACTORIES[name]()
    for bad in FORBIDDEN:
        assert bad not in html.lower(), bad
    assert "http" not in text.lower()


def test_codes_and_booking_details_are_still_shown(monkeypatch):
    monkeypatch.setattr(get_settings(), "email_buttons", False)
    _, text, html = t.session_otp_email("محمد", "123456", 5)
    assert "123456" in text and "123456" in html and "5 دقائق" in html
    _, _, html = t.booking_confirmation_email(
        name="x", reference="REF-1", slot_date="2026-12-10", period="morning", visitors=2, has_qr=True, is_real=False
    )
    assert "REF-1" in html and "cid:permit-qr" in html  # the embedded QR image stays


def test_existing_callers_keep_working_signatures():
    assert list(inspect.signature(t.session_otp_email).parameters) == ["name", "code", "minutes", "account_id"]
    assert list(inspect.signature(t.reset_otp_email).parameters) == ["name", "email", "code", "minutes"]
    assert "download_url" in inspect.signature(t.booking_confirmation_email).parameters
    assert "action_url" in inspect.signature(t.slot_availability_email).parameters
