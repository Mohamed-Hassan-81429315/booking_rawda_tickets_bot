"""Add opt-in permit emails to appointment watches."""

from alembic import op
import sqlalchemy as sa


revision = "0007_watch_email_on_booking"
down_revision = "246e94ac7cd0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "watches",
        sa.Column(
            "email_on_booking",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )


def downgrade() -> None:
    op.drop_column("watches", "email_on_booking")
