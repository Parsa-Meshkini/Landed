"""email reminders off by default (#64)

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-12 12:00:00

The consent was pre-ticked for everyone, which is not valid express consent under CASL, and
Landed has never sent email. Turn it off for existing accounts; people opt in once email exists.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '0003'
down_revision: str | None = '0002'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(sa.text("UPDATE consent_preferences SET email_reminders = false"))


def downgrade() -> None:
    # Nothing to restore: the old values were a default, not a choice anyone made.
    pass
