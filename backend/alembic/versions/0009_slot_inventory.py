"""Persist remaining capacity for each appointment slot."""

from alembic import op
import sqlalchemy as sa


revision = "0009_slot_inventory"
down_revision = "0008_watch_email_on_slot_found"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "slot_inventory",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("slot_date", sa.Date(), nullable=False),
        sa.Column("slot_period", sa.String(length=20), nullable=False),
        sa.Column("capacity_left", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slot_date", "slot_period", name="uq_slot_inventory_date_period"),
    )
    op.create_index("ix_slot_inventory_slot_date", "slot_inventory", ["slot_date"])


def downgrade() -> None:
    op.drop_index("ix_slot_inventory_slot_date", table_name="slot_inventory")
    op.drop_table("slot_inventory")
