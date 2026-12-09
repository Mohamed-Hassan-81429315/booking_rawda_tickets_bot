import os

os.environ.update(
    DATABASE_URL="sqlite:///./test.db",
    SECRET_KEY="jsujhdww285%^djhjsdbmasd msdnbnbnfdbfmnbfbe",
    FERNET_KEY="MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDE=",
    PROVIDER="https://services.nusuk.sa/nusuk-svc",
    ENV="test",
    MAIL_HOST="smtp.test",
    MAIL_PORT="587",
    MAIL_USERNAME="bot@test.dev",
    MAIL_PASSWORD="app-password",
    MAIL_FROM_ADDRESS="bot@test.dev",
)

import re

import pytest
from fastapi.testclient import TestClient

import app.models  # noqa: F401
from app.db.base import Base
from app.db.session import engine
from app.main import app
from app.services import mailer
from app.services.otp_store import MemoryOtpStore
from app.services import otp_store


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield


@pytest.fixture(autouse=True)
def fake_otp_delivery(monkeypatch):
    """No Redis and no real SMTP in tests: keep OTPs in memory and capture outgoing mail."""
    sent: list[dict] = []
    monkeypatch.setattr(otp_store, "_STORE", MemoryOtpStore())

    def capture_email(to, subject, body, html=None, inline_png=None):
        sent.append({"to": to, "subject": subject, "body": body, "html": html, "inline_png": inline_png})

    monkeypatch.setattr(mailer, "send_email", capture_email)
    return sent


@pytest.fixture
def sent_mail(fake_otp_delivery):
    return fake_otp_delivery


def otp_from(mail: dict) -> str:
    return re.search(r"\b(\d{6})\b", mail["body"]).group(1)


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def auth(client):
    r = client.post("/api/v1/auth/register", json={"email": "a@x.com", "password": "password123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def active_account(client, auth, sent_mail):
    acc = client.post("/api/v1/accounts", json={"label": "Main", "identifier": "u@x.com"}, headers=auth).json()
    assert client.post(f"/api/v1/accounts/{acc['id']}/login/start", headers=auth).status_code == 202
    r = client.post(f"/api/v1/accounts/{acc['id']}/login/verify", json={"otp": otp_from(sent_mail[-1])}, headers=auth)
    assert r.json()["status"] == "active"
    return acc
