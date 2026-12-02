"""add permits.source (which provider issued the permit)

Revision ID: 0004
Revises: 0003
"""
from alembic import op
import sqlalchemy as sa

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Every permit created so far came from the mock provider.
    op.add_column("permits", sa.Column("source", sa.String(length=20), nullable=False, server_default="mock"))


def downgrade() -> None:
    op.drop_column("permits", "source")
