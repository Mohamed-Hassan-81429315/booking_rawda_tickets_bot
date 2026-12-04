from tests.conftest import otp_from

P = "/api/v1"
EMAIL = "reset@x.com"


def _register(client, name="محمد حسن"):
    client.post(f"{P}/auth/register", json={"email": EMAIL, "password": "oldpassword1", "full_name": name})


def test_reset_flow_changes_password(client, sent_mail):
    _register(client)
    assert client.post(f"{P}/auth/forgot-password", json={"email": EMAIL}).status_code == 202
    assert len(sent_mail) == 1 and sent_mail[0]["to"] == EMAIL
    r = client.post(f"{P}/auth/reset-password", json={"email": EMAIL, "otp": otp_from(sent_mail[0]), "new_password": "brandnewpass9"})
    assert r.status_code == 200
    assert client.post(f"{P}/auth/login", json={"email": EMAIL, "password": "oldpassword1"}).status_code == 401
    assert client.post(f"{P}/auth/login", json={"email": EMAIL, "password": "brandnewpass9"}).status_code == 200


def test_email_is_html_with_code_and_name(client, sent_mail):
    _register(client)
    client.post(f"{P}/auth/forgot-password", json={"email": EMAIL})
    mail = sent_mail[0]
    code = otp_from(mail)
    assert code in mail["html"] and "محمد حسن" in mail["html"] and "10 دقائق" in mail["html"]
    assert mail["subject"].startswith("[الروضة الشريفة]")


def test_unknown_email_gets_same_answer_and_no_mail(client, sent_mail):
    r = client.post(f"{P}/auth/forgot-password", json={"email": "nobody@x.com"})
    assert r.status_code == 202 and sent_mail == []
    r2 = client.post(f"{P}/auth/reset-password", json={"email": "nobody@x.com", "otp": "123456", "new_password": "whatever123"})
    assert r2.status_code == 400


def test_resend_cooldown_sends_one_mail(client, sent_mail):
    _register(client)
    for _ in range(3):
        assert client.post(f"{P}/auth/forgot-password", json={"email": EMAIL}).status_code == 202
    assert len(sent_mail) == 1


def test_wrong_code_rejected_and_locks(client, sent_mail):
    _register(client)
    client.post(f"{P}/auth/forgot-password", json={"email": EMAIL})
    code = otp_from(sent_mail[0])
    wrong = "000000" if code != "000000" else "111111"
    body = {"email": EMAIL, "otp": wrong, "new_password": "brandnewpass9"}
    for _ in range(5):
        assert client.post(f"{P}/auth/reset-password", json=body).status_code == 400
    ok = {"email": EMAIL, "otp": code, "new_password": "brandnewpass9"}
    assert client.post(f"{P}/auth/reset-password", json=ok).status_code == 400  # locked


def test_session_otp_email_is_html_too(client, auth, sent_mail):
    acc = client.post(f"{P}/accounts", json={"label": "A", "identifier": "owner@x.com"}, headers=auth).json()
    client.post(f"{P}/accounts/{acc['id']}/login/start", headers=auth)
    mail = sent_mail[0]
    assert otp_from(mail) in mail["html"] and "5 دقائق" in mail["html"] and "نسك" in mail["subject"]


def test_reset_email_has_no_buttons_or_links_when_switched_off(client, sent_mail, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "email_buttons", False)
    _register(client)
    client.post(f"{P}/auth/forgot-password", json={"email": EMAIL})
    mail = sent_mail[0]
    assert otp_from(mail) in mail["html"]
    for forbidden in ("<a ", "href=", "<button", "http://", "https://"):
        assert forbidden not in mail["html"].lower()
    assert "http" not in mail["body"].lower()


def test_session_email_has_no_buttons_or_links_when_switched_off(client, auth, sent_mail, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "email_buttons", False)
    acc = client.post(f"{P}/accounts", json={"label": "A", "identifier": "owner@x.com"}, headers=auth).json()
    client.post(f"{P}/accounts/{acc['id']}/login/start", headers=auth)
    mail = sent_mail[0]
    assert otp_from(mail) in mail["html"]
    for forbidden in ("<a ", "href=", "<button", "http://", "https://"):
        assert forbidden not in mail["html"].lower()
