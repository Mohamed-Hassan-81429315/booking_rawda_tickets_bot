"""add users.created_via_credentials_login

Revision ID: 0012_created_via_credentials_login
Revises: 0011_user_is_verified
"""
from alembic import op
import sqlalchemy as sa

revision = "0012_created_via_credentials_login"
down_revision = "0011_user_is_verified"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("created_via_credentials_login", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.alter_column("users", "created_via_credentials_login", server_default=None)


def downgrade() -> None:
    op.drop_column("users", "created_via_credentials_login")
