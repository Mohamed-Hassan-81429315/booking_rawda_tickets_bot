import pytest

from app.core.config import get_settings
from app.services import email_templates as t
from app.services.links import frontend_link

SITE = "https://nusuk-rawdah.vercel.app"


@pytest.fixture
def cfg(monkeypatch):
    s = get_settings()

    def set_(**kw):
        for k, v in kw.items():
            monkeypatch.setattr(s, k, v)

    set_(email_buttons=True)
    return set_


def test_reset_button_opens_the_deployed_site_under_the_locale(cfg):
    cfg(frontend_url=SITE, frontend_locale="ar", env="production")
    _, text, html = t.reset_otp_email("محمد", "mhmdhsnbdalbdy6@gmail.com", "883076", 10)
    url = f"{SITE}/ar/forgot-password?email=mhmdhsnbdalbdy6%40gmail.com#code=883076"
    assert f'href="{url}"' in html and url in text
    assert "localhost" not in html and "localhost" not in text
    assert "متابعة إعادة تعيين كلمة المرور" in html


def test_no_locale_prefix_when_not_configured(cfg):
    cfg(frontend_url=SITE + "/", frontend_locale="", env="production")
    assert frontend_link("/permits") == f"{SITE}/permits"


def test_slashes_around_locale_and_missing_scheme_are_tolerated(cfg):
    cfg(frontend_url="nusuk-rawdah.vercel.app", frontend_locale="/ar/", env="production")
    assert frontend_link("permits") == "https://mustafarawdatickets.vercel.app/ar/permits"


def test_a_localhost_link_never_leaves_a_production_server(cfg):
    cfg(frontend_url="http://localhost:3000", frontend_locale="ar", env="production")
    assert frontend_link("/permits") is None
    _, text, html = t.reset_otp_email("محمد", "a@x.com", "123456", 10)
    assert "<a " not in html and "localhost" not in html and "http" not in text.lower()
    assert "123456" in html  # the code itself is still delivered


def test_localhost_links_are_fine_in_development(cfg):
    cfg(frontend_url="http://localhost:3000", frontend_locale="", env="development")
    _, _, html = t.reset_otp_email("محمد", "a@x.com", "123456", 10)
    assert 'href="http://localhost:3000/forgot-password?email=a%40x.com#code=123456"' in html


def test_buttons_can_be_switched_off(cfg):
    cfg(frontend_url=SITE, email_buttons=False, env="production")
    _, text, html = t.reset_otp_email("محمد", "a@x.com", "123456", 10)
    assert "<a " not in html and "http" not in text.lower()


def test_session_email_points_to_the_right_account(cfg):
    cfg(frontend_url=SITE, frontend_locale="ar", env="production")
    _, text, html = t.session_otp_email("محمد", "123456", 5, 7)
    assert f"{SITE}/ar/accounts#account=7&amp;code=123456" in html
    assert f"{SITE}/ar/accounts#account=7&code=123456" in text


def test_booking_and_slot_emails_use_the_same_site(cfg):
    cfg(frontend_url=SITE, frontend_locale="ar", env="production")
    _, _, html = t.booking_confirmation_email(
        name="x", reference="R1", slot_date="2026-12-10", period="morning", visitors=1,
        has_qr=True, is_real=False, download_url=f"{SITE}/api/qr/1.png",
    )
    assert f'href="{SITE}/ar/permits"' in html and f'href="{SITE}/api/qr/1.png"' in html
    _, _, html = t.slot_availability_email(name="x", slots=[("2026-12-10", "morning", 4)], action_url=f"{SITE}/ar/dashboard")
    assert f'href="{SITE}/ar/dashboard"' in html
    # a localhost link passed in by a caller is dropped in production
    cfg(frontend_url=SITE)
    _, _, html = t.slot_availability_email(name="x", slots=[("2026-12-10", "morning", 4)], action_url="http://localhost:3000/dashboard")
    assert "localhost" not in html
