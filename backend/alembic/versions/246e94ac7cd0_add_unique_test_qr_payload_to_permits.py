"""Add unique test QR payload to permits."""

from alembic import op
import sqlalchemy as sa

# Alembic migration identifiers
revision = "246e94ac7cd0"
down_revision = "0006_unique_nusuk_account_fields"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "permits",
        sa.Column(
            "test_qr_payload",
            sa.String(length=100),
            nullable=True,
        ),
    )

    op.create_unique_constraint(
        "uq_permits_test_qr_payload",
        "permits",
        ["test_qr_payload"],
    )


def downgrade():
    op.drop_constraint(
        "uq_permits_test_qr_payload",
        "permits",
        type_="unique",
    )

    op.drop_column("permits", "test_qr_payload")
