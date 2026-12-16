"""Campus Pass redemption: 90 days of Plus from an organization code (e.g. YORKU-K7QM-P4XD).

The code's `used_count` is incremented with a single conditional UPDATE, so concurrent
redemptions can never exceed `max_uses`.
"""

from datetime import timedelta

from sqlalchemy import or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.base import utcnow
from app.models import CampusCode, Subscription, User
from app.models.enums import SubscriptionStatus, SubscriptionTier
from app.services import plans


async def redeem(db: AsyncSession, user: User, raw_code: str) -> tuple[CampusCode, Subscription]:
    """Grant Campus Pass Plus days. Does **not** qualify referrals (#58): referral
    rewards only fire when the friend becomes a *paying* Stripe Plus subscriber,
    so a shared campus code cannot be farmed for unlimited free months.
    """
    code = "".join(raw_code.split()).upper()  # tolerate pasted spaces/line breaks
    sub = await plans.get_subscription(db, user)
    if sub.campus_code_id is not None:
        raise AppError(409, "CAMPUS_PASS_ALREADY_USED", "A Campus Pass was already redeemed")
    if plans.effective_tier(sub) == SubscriptionTier.PLUS and sub.stripe_sub_id:
        raise AppError(409, "ALREADY_PLUS", "You already have an active Landed Plus subscription")

    campus = await db.scalar(select(CampusCode).where(CampusCode.code == code))
    if campus is None or not campus.active:
        raise AppError(404, "CAMPUS_CODE_INVALID", "That Campus Pass code isn't valid")

    now = utcnow()
    result = await db.execute(
        update(CampusCode)
        .where(
            CampusCode.id == campus.id,
            CampusCode.active.is_(True),
            or_(CampusCode.max_uses.is_(None), CampusCode.used_count < CampusCode.max_uses),
            or_(CampusCode.expires_at.is_(None), CampusCode.expires_at > now),
        )
        .values(used_count=CampusCode.used_count + 1)
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        raise AppError(409, "CAMPUS_CODE_UNAVAILABLE",
                       "That Campus Pass code has expired or reached its limit")
    await db.refresh(campus)

    sub.tier = SubscriptionTier.CAMPUS_PASS
    sub.status = SubscriptionStatus.TRIALING
    sub.campus_code_id = campus.id
    sub.current_period_end = now + timedelta(days=campus.trial_days)
    await db.flush()
    return campus, sub
