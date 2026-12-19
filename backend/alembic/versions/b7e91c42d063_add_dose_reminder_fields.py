"""add dose reminder fields

Revision ID: b7e91c42d063
Revises: 58b134cd9ad4
Create Date: 2026-12-08 14:14:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "b7e91c42d063"
down_revision: Union[str, Sequence[str], None] = "58b134cd9ad4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "dose_events",
        sa.Column("reminder_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
    )
    op.add_column(
        "dose_events",
        sa.Column("last_reminded_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("dose_events", "last_reminded_at")
    op.drop_column("dose_events", "reminder_count")
