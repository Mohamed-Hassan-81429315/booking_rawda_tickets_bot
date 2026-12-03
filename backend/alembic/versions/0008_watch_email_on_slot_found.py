"""Add opt-in email alerts for newly available appointment times."""

from alembic import op
import sqlalchemy as sa


revision = "0008_watch_email_on_slot_found"
down_revision = "0007_watch_email_on_booking"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "watches",
        sa.Column(
            "email_on_slot_found",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )


def downgrade() -> None:
    op.drop_column("watches", "email_on_slot_found")
