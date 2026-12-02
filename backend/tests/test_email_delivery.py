from app.services import mailer
from tests.conftest import otp_from

P = "/api/v1"


def _account(client, auth):
    return client.post(f"{P}/accounts", json={"label": "A", "identifier": "owner@x.com"}, headers=auth).json()


def test_start_login_reports_email_delivery(client, auth, sent_mail):
    acc = _account(client, auth)
    r = client.post(f"{P}/accounts/{acc['id']}/login/start", headers=auth)
    assert r.status_code == 202 and r.json()["delivery"] == "sent" and len(sent_mail) == 1
    assert otp_from(sent_mail[0])


def test_start_login_admits_when_smtp_is_not_configured(client, auth, sent_mail, monkeypatch):
    monkeypatch.setattr(mailer, "smtp_configured", lambda: False)
    acc = _account(client, auth)
    r = client.post(f"{P}/accounts/{acc['id']}/login/start", headers=auth)
    assert r.status_code == 202 and r.json()["delivery"] == "log" and sent_mail == []


def test_forgot_password_says_so_when_smtp_is_not_configured(client, sent_mail, monkeypatch):
    client.post(f"{P}/auth/register", json={"email": "u@x.com", "password": "password123"})
    monkeypatch.setattr(mailer, "smtp_configured", lambda: False)
    r = client.post(f"{P}/auth/forgot-password", json={"email": "u@x.com"})
    assert r.status_code == 502 and "MAIL_" in r.json()["detail"] and sent_mail == []
    # same answer for an unknown email, so it reveals nothing about accounts
    r2 = client.post(f"{P}/auth/forgot-password", json={"email": "nobody@x.com"})
    assert r2.status_code == 502
