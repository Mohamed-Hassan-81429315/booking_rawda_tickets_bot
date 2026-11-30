import base64
from datetime import date, datetime, timedelta, timezone

import httpx

from app.core.config import get_settings
from app.services.errors import (
    InvalidOtp,
    ProviderError,
    ProviderNotConfigured,
    SessionExpired,
    SlotUnavailable,
)
from app.services.providers.base import BookingResult, NusukProvider, SessionInfo, Slot


class OfficialNusukProvider(NusukProvider):
    """Adapter for the official/authorized Nusuk API.

    The paths and payloads below are the adapter contract used by this project.
    Map them to the official API specification you are granted access to; only
    this file needs to change."""

    def __init__(self) -> None:
        s = get_settings()
        if not s.nusuk_api_base_url or not s.nusuk_api_key:
            raise ProviderNotConfigured()
        self._client = httpx.Client(
            base_url=s.nusuk_api_base_url,
            headers={"X-API-Key": s.nusuk_api_key},
            timeout=15,
        )

    def _request(self, method: str, path: str, token: str | None = None, **kw) -> dict:
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        try:
            r = self._client.request(method, path, headers=headers, **kw)
        except httpx.HTTPError as exc:
            raise ProviderError(f"Network error: {exc.__class__.__name__}") from exc
        if r.status_code == 401:
            raise SessionExpired()
        if r.status_code in (409, 410):
            raise SlotUnavailable()
        if r.status_code >= 400:
            raise ProviderError(f"Provider returned {r.status_code}")
        return r.json()

    def start_login(self, identifier: str, notify_email: str | None = None, owner_name: str | None = None, account_id: int | None = None) -> str:
        return self._request("POST", "/auth/otp/request", json={"identifier": identifier})["challenge_id"]

    def complete_login(self, challenge_id: str, otp: str) -> SessionInfo:
        try:
            data = self._request("POST", "/auth/otp/verify", json={"challenge_id": challenge_id, "otp": otp})
        except SessionExpired as exc:
            raise InvalidOtp() from exc
        exp = datetime.now(timezone.utc) + timedelta(seconds=int(data.get("expires_in", 3600)))
        return SessionInfo(token=data["token"], expires_at=exp)

    def list_slots(self, token: str, date_from: date, date_to: date) -> list[Slot]:
        data = self._request(
            "GET", "/rawdah/slots", token, params={"from": date_from.isoformat(), "to": date_to.isoformat()}
        )
        return [
            Slot(id=str(i["id"]), date=date.fromisoformat(i["date"]), period=i["period"], capacity_left=int(i["capacity_left"]))
            for i in data["slots"]
        ]

    def book(self, token: str, slot: Slot, visitors: int) -> BookingResult:
        data = self._request("POST", "/rawdah/bookings", token, json={"slot_id": slot.id, "visitors": visitors})
        return BookingResult(
            reference=str(data["reference"]),
            document=base64.b64decode(data["document_base64"]),
            content_type=data["content_type"],
        )
