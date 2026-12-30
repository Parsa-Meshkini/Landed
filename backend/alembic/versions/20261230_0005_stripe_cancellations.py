"""remember Stripe cancellations owed by deleted accounts until Stripe confirms (#109)

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-30 18:00:00

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '0005'
down_revision: str | None = '0004'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        'stripe_cancellations',
        sa.Column('stripe_sub_id', sa.String(length=64), nullable=False),
        sa.Column('attempts', sa.Integer(), nullable=False),
        sa.Column('next_attempt_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('last_error', sa.String(length=120), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stripe_cancellations')),
        sa.UniqueConstraint('stripe_sub_id', name=op.f('uq_stripe_cancellations_stripe_sub_id')),
    )
    op.create_index(
        op.f('ix_stripe_cancellations_next_attempt_at'),
        'stripe_cancellations', ['next_attempt_at'], unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f('ix_stripe_cancellations_next_attempt_at'), table_name='stripe_cancellations'
    )
    op.drop_table('stripe_cancellations')
