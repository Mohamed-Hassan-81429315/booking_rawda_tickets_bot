
"""add users.is_verified

Revision ID: 0011_user_is_verified
Revises: 0010_provider_capacity
"""

from alembic import op
import sqlalchemy as sa

revision = "0011_user_is_verified"
down_revision = "0010_provider_capacity"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "is_verified",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.alter_column(
        "users",
        "is_verified",
        server_default=None,
    )


def downgrade() -> None:
    op.drop_column("users", "is_verified")
