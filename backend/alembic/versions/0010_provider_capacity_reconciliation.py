"""Reconcile live provider capacity with recent local bookings."""

from alembic import op
import sqlalchemy as sa


revision = "0010_provider_capacity"
down_revision = "0009_slot_inventory"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "slot_inventory",
        sa.Column("provider_capacity", sa.Integer(), nullable=True),
    )
    op.add_column(
        "slot_inventory",
        sa.Column("pending_booked", sa.Integer(), server_default="0", nullable=False),
    )


def downgrade() -> None:
    op.drop_column("slot_inventory", "pending_booked")
    op.drop_column("slot_inventory", "provider_capacity")
