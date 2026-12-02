"""Production adapter for the *authorized* Nusuk API.

IMPORTANT: no public Nusuk API spec exists that this project can rely on.
Endpoint paths and field names are therefore NOT hard-coded as facts: they come
from `ENDPOINTS` / `FIELDS` below, which you must map to the specification
issued to you by the Ministry of Hajj and Umrah / Nusuk. Until you do, set
NUSUK_API_CONTRACT_VERIFIED=false and the provider refuses to serve data.

Safety properties:
  * https only, and host must be in NUSUK_ALLOWED_HOSTS (so data provably
    comes from the host you were granted).
  * Responses are schema-validated; any drift raises ProviderError (fail closed)
    instead of showing or booking wrong data.
  * Reads retry with backoff; bookings are NEVER blindly retried. They carry an
    Idempotency-Key, and are retried only if NUSUK_API_SUPPORTS_IDEMPOTENCY=true.
  * Circuit breaker stops hammering the provider when it is failing / throttling.
"""
import base64
import logging
import random
import threading
import time
import uuid
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.core.config import get_settings
from app.services.errors import (
    InvalidOtp,
    ProviderError,
    ProviderNotConfigured,
    SessionExpired,
    SlotUnavailable,
)
from app.services.providers.base import BookingResult, NusukProvider, SessionInfo, Slot

log = logging.getLogger("nusuk.official")
RIYADH = ZoneInfo("Asia/Riyadh")

# ---- MAP THESE TO THE OFFICIAL SPEC (the only part that should ever change) ----
ENDPOINTS = {
    "otp_request": ("POST", "/auth/otp/request"),
    "otp_verify": ("POST", "/auth/otp/verify"),
    "slots": ("GET", "/rawdah/slots"),
    "book": ("POST", "/rawdah/bookings"),
}
# ---------------------------------------------------------------------------------


# ---- response schemas (fail closed on drift) ----
class _Challenge(BaseModel):
    challenge_id: str


class _Token(BaseModel):
    token: str
    expires_in: int = Field(default=3600, gt=0, le=86400)


class _SlotIn(BaseModel):
    id: str | int
    date: date
    period: str
    capacity_left: int = Field(ge=0)


class _Slots(BaseModel):
    slots: list[_SlotIn]


class _Booking(BaseModel):
    reference: str | int
    document_base64: str
    content_type: str


class _Breaker:
    def __init__(self, threshold: int = 5, cooldown: int = 60) -> None:
        self.threshold, self.cooldown = threshold, cooldown
        self.fails, self.opened_at = 0, 0.0
        self._lock = threading.Lock()

    def check(self) -> None:
        with self._lock:
            if self.fails >= self.threshold and time.monotonic() - self.opened_at < self.cooldown:
                raise ProviderError("Provider temporarily paused (circuit open)")

    def ok(self) -> None:
        with self._lock:
            self.fails = 0

    def fail(self) -> None:
        with self._lock:
            self.fails += 1
            if self.fails >= self.threshold:
                self.opened_at = time.monotonic()


class OfficialNusukProvider(NusukProvider):
    def __init__(self) -> None:
        s = get_settings()
        if not s.nusuk_api_base_url or not s.nusuk_api_key:
            raise ProviderNotConfigured()
        if not getattr(s, "nusuk_api_contract_verified", False):
            raise ProviderNotConfigured()  # ENDPOINTS not yet mapped to the official spec

        parsed = urlparse(s.nusuk_api_base_url)
        allowed = {h.lower() for h in getattr(s, "nusuk_allowed_hosts", [])}
        if parsed.scheme != "https":
            raise ProviderNotConfigured()
        if not allowed or (parsed.hostname or "").lower() not in allowed:
            raise ProviderNotConfigured()  # refuse any host not explicitly granted

        self._idempotent = bool(getattr(s, "nusuk_api_supports_idempotency", False))
        self._breaker = _Breaker()
        self._client = httpx.Client(
            base_url=s.nusuk_api_base_url,
            headers={"X-API-Key": s.nusuk_api_key, "User-Agent": "rawdah-platform/1.0"},
            timeout=httpx.Timeout(15, connect=5),
            follow_redirects=False,  # never silently leave the allowed host
        )

    def close(self) -> None:
        self._client.close()

    # ---- transport ----
    def _request(self, key: str, token: str | None = None, *, retry: bool = False,
                 idem_key: str | None = None, **kw) -> dict:
        method, path = ENDPOINTS[key]
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        if idem_key:
            headers["Idempotency-Key"] = idem_key
        attempts = 3 if retry else 1
        self._breaker.check()

        for n in range(attempts):
            try:
                r = self._client.request(method, path, headers=headers, **kw)
            except httpx.HTTPError as exc:
                self._breaker.fail()
                if n + 1 < attempts:
                    self._sleep(n)
                    continue
                raise ProviderError(f"Network error: {exc.__class__.__name__}") from exc

            if r.status_code == 401:
                raise SessionExpired()
            if r.status_code in (409, 410):
                raise SlotUnavailable()
            if r.status_code == 429 or r.status_code >= 500:
                self._breaker.fail()
                if n + 1 < attempts:
                    self._sleep(n, r.headers.get("Retry-After"))
                    continue
                raise ProviderError(f"Provider returned {r.status_code}")
            if r.status_code >= 400:
                raise ProviderError(f"Provider returned {r.status_code}")
            self._breaker.ok()
            try:
                return r.json()
            except ValueError as exc:
                raise ProviderError("Provider returned non-JSON") from exc
        raise ProviderError("Provider unavailable")

    @staticmethod
    def _sleep(attempt: int, retry_after: str | None = None) -> None:
        if retry_after and retry_after.isdigit():
            time.sleep(min(int(retry_after), 10))
        else:
            time.sleep(min(2**attempt, 8) + random.random() * 0.3)

    @staticmethod
    def _parse(model, data):
        try:
            return model.model_validate(data)
        except ValidationError as exc:
            log.error("Provider schema drift: %s", exc.errors()[:3])
            raise ProviderError("Unexpected provider response format") from exc

    # ---- NusukProvider interface ----
    def start_login(self, identifier: str, notify_email: str | None = None,
                    owner_name: str | None = None, account_id: int | None = None) -> str:
        data = self._request("otp_request", json={"identifier": identifier})
        return self._parse(_Challenge, data).challenge_id

    def complete_login(self, challenge_id: str, otp: str) -> SessionInfo:
        try:
            data = self._request("otp_verify", json={"challenge_id": challenge_id, "otp": otp})
        except SessionExpired as exc:
            raise InvalidOtp() from exc
        t = self._parse(_Token, data)
        return SessionInfo(token=t.token, expires_at=datetime.now(timezone.utc) + timedelta(seconds=t.expires_in))

    def list_slots(self, token: str, date_from: date, date_to: date) -> list[Slot]:
        data = self._request(
            "slots", token, retry=True,
            params={"from": date_from.isoformat(), "to": date_to.isoformat()},
        )
        out = []
        for i in self._parse(_Slots, data).slots:
            if not (date_from <= i.date <= date_to):
                continue  # drop anything outside the requested window
            out.append(Slot(id=str(i.id), date=i.date, period=i.period, capacity_left=i.capacity_left))
        return out

    def book(self, token: str, slot: Slot, visitors: int) -> BookingResult:
        if visitors < 1:
            raise ProviderError("Invalid visitor count")
        idem = str(uuid.uuid4())
        data = self._request(
            "book", token, retry=self._idempotent, idem_key=idem,
            json={"slot_id": slot.id, "visitors": visitors},
        )
        b = self._parse(_Booking, data)
        try:
            doc = base64.b64decode(b.document_base64, validate=True)
        except ValueError as exc:
            raise ProviderError("Invalid permit document") from exc
        log.info("Booked reference=%s slot=%s", b.reference, slot.id)  # no PII / tokens
        return BookingResult(reference=str(b.reference), document=doc, content_type=b.content_type)