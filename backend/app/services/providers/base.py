from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import date, datetime


@dataclass(frozen=True)
class Slot:
    id: str
    date: date
    period: str
    capacity_left: int


@dataclass(frozen=True)
class SessionInfo:
    token: str
    expires_at: datetime


@dataclass(frozen=True)
class BookingResult:
    reference: str
    document: bytes  # QR image or PDF issued by the platform
    content_type: str  # image/png | image/jpeg | application/pdf


class NusukProvider(ABC):
    """Contract for an authorized Nusuk integration.

    OTPs are always entered by the account owner; implementations must never
    bypass OTP, CAPTCHA or other access controls."""

    @abstractmethod
    def start_login(self, identifier: str, notify_email: str | None = None, owner_name: str | None = None, account_id: int | None = None) -> str:
        """Request an OTP be sent to the owner. Returns a challenge id.

        notify_email is a fallback address for providers that deliver the OTP themselves."""

    @abstractmethod
    def complete_login(self, challenge_id: str, otp: str) -> SessionInfo: ...

    @abstractmethod
    def list_slots(self, token: str, date_from: date, date_to: date) -> list[Slot]: ...

    @abstractmethod
    def book(self, token: str, slot: Slot, visitors: int) -> BookingResult: ...
