
import re
from datetime import date, datetime
from typing import Literal, Self

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)

Period = Literal["any", "morning", "afternoon", "evening"]


class AccountCreate(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    identifier: EmailStr = Field(max_length=255)

    @field_validator("label", mode="before")
    @classmethod
    def trim_label(cls, value: str) -> str:
        return (
            re.sub(r"\s+", " ", value).strip()
            if isinstance(value, str)
            else value
        )


class AccountOut(BaseModel):
    id: int
    label: str
    identifier: str
    status: str
    session_expires_at: datetime | None

    model_config = {"from_attributes": True}


class OtpVerify(BaseModel):
    otp: str = Field(
        min_length=4,
        max_length=10,
        pattern=r"^\d+$",
    )


class WatchCreate(BaseModel):
    account_id: int
    date_from: date
    date_to: date
    period: Period = "any"
    visitors: int = Field(default=1, ge=1, le=10)
    auto_book: bool = False
    email_on_booking: bool = False
    email_on_slot_found: bool = False

    @model_validator(mode="after")
    def check_range(self) -> Self:
        if self.date_to < self.date_from:
            raise ValueError(
                "date_to must be on or after date_from"
            )

        if (self.date_to - self.date_from).days > 31:
            raise ValueError("range cannot exceed 31 days")

        return self


class WatchUpdate(BaseModel):
    is_active: bool | None = None
    auto_book: bool | None = None


class WatchOut(BaseModel):
    id: int
    account_id: int
    date_from: date
    date_to: date
    period: str
    visitors: int
    auto_book: bool
    email_on_booking: bool
    email_on_slot_found: bool
    is_active: bool
    last_checked_at: datetime | None
    last_error: str | None
    permit_id: int | None = None
    permit_count: int = 0

    model_config = {"from_attributes": True}


class SlotOut(BaseModel):
    id: str
    date: date
    period: str
    capacity_left: int


class BookRequest(BaseModel):
    account_id: int
    slot_id: str
    date: date
    period: str
    visitors: int = Field(default=1, ge=1, le=10)


class PermitOut(BaseModel):
    id: int
    account_id: int
    reference: str
    slot_date: date
    slot_period: str
    visitors: int
    status: str
    source: str
    has_qr: bool

    # Original payload decoded from the provider-issued QR.
    qr_text: str | None = None

    created_at: datetime


class NotificationOut(BaseModel):
    id: int
    kind: str
    message: str
    payload: dict | None = None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}
