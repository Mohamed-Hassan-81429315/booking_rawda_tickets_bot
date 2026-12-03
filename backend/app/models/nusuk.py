
from datetime import date, datetime

from sqlalchemy import (
    JSON,
    Date,
    DateTime,
    ForeignKey,
    Index,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, utcnow


class NusukAccount(Base):
    """A Nusuk identity. Only an encrypted, user-authorized session token is stored,
    never the Nusuk password or OTP."""

    __tablename__ = "nusuk_accounts"
    __table_args__ = (
        Index(
            "uq_nusuk_accounts_user_label_ci",
            "user_id",
            text("lower(trim(label))"),
            unique=True,
        ),
        Index(
            "uq_nusuk_accounts_user_identifier_ci",
            "user_id",
            text("lower(identifier)"),
            unique=True,
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    label: Mapped[str] = mapped_column(String(100))
    identifier: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    pending_challenge: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )
    session_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    session_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )


class Watch(Base):
    __tablename__ = "watches"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    account_id: Mapped[int] = mapped_column(
        ForeignKey("nusuk_accounts.id", ondelete="CASCADE")
    )
    date_from: Mapped[date] = mapped_column(Date)
    date_to: Mapped[date] = mapped_column(Date)
    period: Mapped[str] = mapped_column(String(20), default="any")
    visitors: Mapped[int] = mapped_column(default=1)
    auto_book: Mapped[bool] = mapped_column(default=False)
    email_on_booking: Mapped[bool] = mapped_column(default=False)
    email_on_slot_found: Mapped[bool] = mapped_column(default=False)
    is_active: Mapped[bool] = mapped_column(default=True)
    notified_slot_ids: Mapped[list] = mapped_column(JSON, default=list)
    last_checked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_error: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    kind: Mapped[str] = mapped_column(String(30))
    message: Mapped[str] = mapped_column(String(500))
    payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    is_read: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )


class Permit(Base):
    __tablename__ = "permits"
    __table_args__ = (
        UniqueConstraint(
            "test_qr_payload",
            name="uq_permits_test_qr_payload",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    account_id: Mapped[int] = mapped_column(
        ForeignKey("nusuk_accounts.id", ondelete="CASCADE")
    )
    watch_id: Mapped[int | None] = mapped_column(
        ForeignKey("watches.id", ondelete="SET NULL"), nullable=True
    )

    reference: Mapped[str] = mapped_column(String(100))
    slot_date: Mapped[date] = mapped_column(Date)
    slot_period: Mapped[str] = mapped_column(String(20))
    visitors: Mapped[int] = mapped_column(default=1)

    status: Mapped[str] = mapped_column(
        String(20), default="confirmed"
    )
    source: Mapped[str] = mapped_column(
        String(20), default="Nusuk_Rawda"
    )

    # Original provider-issued QR data. Never replace with random data.
    qr_png: Mapped[bytes | None] = mapped_column(
        LargeBinary, nullable=True
    )
    qr_text: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    # Test-only identifier for your own application sandbox.
    # This is NOT a Nusuk-issued permit credential.
    test_qr_payload: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )


class SlotInventory(Base):
    __tablename__ = "slot_inventory"
    __table_args__ = (
        UniqueConstraint(
            "slot_date",
            "slot_period",
            name="uq_slot_inventory_date_period",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    slot_date: Mapped[date] = mapped_column(Date, index=True)
    slot_period: Mapped[str] = mapped_column(String(20))
    capacity_left: Mapped[int] = mapped_column(default=0)
    provider_capacity: Mapped[int | None] = mapped_column(nullable=True)
    pending_booked: Mapped[int] = mapped_column(default=0, server_default=text("0"))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )
