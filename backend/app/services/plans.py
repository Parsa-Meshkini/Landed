"""Subscription / plan helpers shared by every feature that gates on Landed Plus."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import utcnow
from app.models import Subscription, User
from app.models.enums import SubscriptionStatus, SubscriptionTier
from app.schemas.auth import PlanSummary
from app.schemas.auth import User as UserSchema

PAID_TIERS = (SubscriptionTier.PLUS, SubscriptionTier.CAMPUS_PASS)
LIVE_STATUSES = (SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING)


def _aware(dt: datetime | None) -> datetime | None:
    # SQLite returns naive datetimes; treat them as UTC.
    if dt is not None and dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt


async def get_subscription(db: AsyncSession, user: User) -> Subscription:
    """Return the user's subscription row, creating a FREE one if missing."""
    sub = await db.scalar(select(Subscription).where(Subscription.user_id == user.id))
    if sub is None:
        sub = Subscription(user_id=user.id, tier=SubscriptionTier.FREE,
                           status=SubscriptionStatus.ACTIVE)
        db.add(sub)
        await db.flush()
    return sub


def effective_tier(sub: Subscription | None, now: datetime | None = None) -> SubscriptionTier:
    """PLUS/CAMPUS_PASS only while live and not past `current_period_end` (D4)."""
    if sub is None or sub.tier not in PAID_TIERS or sub.status not in LIVE_STATUSES:
        return SubscriptionTier.FREE
    end = _aware(sub.current_period_end)
    if end is not None and end <= (now or utcnow()):
        return SubscriptionTier.FREE
    return sub.tier


def plan_summary(sub: Subscription | None) -> PlanSummary:
    tier = effective_tier(sub)
    if sub is None:
        return PlanSummary()
    expired = tier == SubscriptionTier.FREE and sub.tier != SubscriptionTier.FREE
    return PlanSummary(
        tier=tier,
        status=SubscriptionStatus.CANCELED if expired else sub.status,
        current_period_end=_aware(sub.current_period_end),
        is_plus=tier in PAID_TIERS,
        cancel_at_period_end=bool(sub.cancel_at_period_end),
    )


async def is_plus(db: AsyncSession, user: User) -> bool:
    return effective_tier(await get_subscription(db, user)) in PAID_TIERS


async def user_out(db: AsyncSession, user: User) -> UserSchema:
    plan = plan_summary(await get_subscription(db, user))
    return UserSchema(
        id=user.id, email=user.email, name=user.name, role=user.role, locale=user.locale,
        newcomer_status=user.newcomer_status, arrival_stage=user.arrival_stage, city=user.city,
        onboarding_done=user.onboarding_done, referral_code=user.referral_code,
        tier=plan.tier, plan=plan, created_at=_aware(user.created_at),
    )


async def extend_plus(db: AsyncSession, user: User, days: int) -> Subscription:
    """Add `days` of Plus access (referral rewards). Paid Stripe subscriptions are credited by
    billing_service instead; here we extend local (non-Stripe) access only."""
    sub = await get_subscription(db, user)
    now = utcnow()
    if sub.stripe_sub_id and effective_tier(sub) == SubscriptionTier.PLUS:
        return sub  # handled by Stripe customer-balance credit
    start = _aware(sub.current_period_end)
    base = start if (effective_tier(sub) in PAID_TIERS and start and start > now) else now
    if effective_tier(sub) == SubscriptionTier.FREE:
        sub.tier = SubscriptionTier.PLUS
        sub.status = SubscriptionStatus.TRIALING
    sub.current_period_end = base + timedelta(days=days)
    return sub
