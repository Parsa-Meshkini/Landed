"""email_reminders default off (CASL / no email yet)

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-12

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(sa.text("UPDATE consent_preferences SET email_reminders = false WHERE email_reminders IS true"))
    op.alter_column(
        "consent_preferences",
        "email_reminders",
        server_default=sa.false(),
        existing_type=sa.Boolean(),
        existing_nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        "consent_preferences",
        "email_reminders",
        server_default=sa.true(),
        existing_type=sa.Boolean(),
        existing_nullable=False,
    )
