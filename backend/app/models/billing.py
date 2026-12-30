import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, false
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, CreatedAtMixin, UUIDPkMixin
from app.models._types import str_enum
from app.models.enums import ReferralStatus, SubscriptionStatus, SubscriptionTier


class CampusCode(UUIDPkMixin, CreatedAtMixin, Base):
    __tablename__ = "campus_codes"

    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    school_name: Mapped[str] = mapped_column(String(160))
    trial_days: Mapped[int] = mapped_column(Integer, default=90)
    max_uses: Mapped[int | None] = mapped_column(Integer)
    used_count: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Subscription(UUIDPkMixin, CreatedAtMixin, Base):
    __tablename__ = "subscriptions"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True
    )
    tier: Mapped[SubscriptionTier] = mapped_column(
        str_enum(SubscriptionTier), default=SubscriptionTier.FREE
    )
    status: Mapped[SubscriptionStatus] = mapped_column(
        str_enum(SubscriptionStatus), default=SubscriptionStatus.ACTIVE
    )
    stripe_customer_id: Mapped[str | None] = mapped_column(String(64), index=True)
    stripe_sub_id: Mapped[str | None] = mapped_column(String(64), unique=True)
    campus_code_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("campus_codes.id", ondelete="SET NULL")
    )
    current_period_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancel_at_period_end: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false()
    )

    user: Mapped["User"] = relationship(back_populates="subscription")  # noqa: F821
    campus_code: Mapped[CampusCode | None] = relationship()


class Referral(UUIDPkMixin, CreatedAtMixin, Base):
    __tablename__ = "referrals"

    referrer_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    referee_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    status: Mapped[ReferralStatus] = mapped_column(
        str_enum(ReferralStatus), default=ReferralStatus.PENDING
    )
    reward_months: Mapped[int] = mapped_column(Integer, default=1)


class StripeCancellation(UUIDPkMixin, CreatedAtMixin, Base):
    """A Stripe subscription that must end because its account was deleted (#109).

    Written in the same transaction as the deletion and removed once Stripe confirms, so an
    outage can never leave someone paying for an account that is gone. Holds no user data.
    """

    __tablename__ = "stripe_cancellations"

    stripe_sub_id: Mapped[str] = mapped_column(String(64), unique=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    next_attempt_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    last_error: Mapped[str | None] = mapped_column(String(120))
