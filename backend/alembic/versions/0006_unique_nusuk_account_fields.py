"""make Nusuk account labels and emails unique per user

Revision ID: 0006_unique_nusuk_account_fields
Revises: 0005_groups_pilgrims
"""
from alembic import op
import sqlalchemy as sa


revision = "0006_unique_nusuk_account_fields"
down_revision = "0005_groups_pilgrims"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index(
        "uq_nusuk_accounts_user_label_ci",
        "nusuk_accounts",
        ["user_id", sa.text("lower(trim(label))")],
        unique=True,
    )
    op.create_index(
        "uq_nusuk_accounts_user_identifier_ci",
        "nusuk_accounts",
        ["user_id", sa.text("lower(identifier)")],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_nusuk_accounts_user_identifier_ci", table_name="nusuk_accounts")
    op.drop_index("uq_nusuk_accounts_user_label_ci", table_name="nusuk_accounts")
