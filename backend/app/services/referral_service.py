"""Referral program ("Give a month, get a month").

- Register / onboarding: `attach_referral` links referee → referrer, Referral is PENDING.
- When the referee becomes a **paying** Stripe Plus subscriber, `qualify_referral` marks it
  QUALIFIED and rewards both users 1 month of Plus (status REWARDED).
- Campus Pass redemption does **not** qualify a referral (#58): shared orientation codes
  must not mint unlimited free months for the referrer.
"""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models import Referral, User
from app.models.enums import ReferralStatus
from app.services import plans

REWARD_DAYS_PER_MONTH = 30


def normalize_code(code: str) -> str:
    return code.strip().upper()


async def attach_referral(db: AsyncSession, referee: User, code: str) -> Referral:
    if referee.referred_by_id is not None:
        raise AppError(409, "ALREADY_REFERRED", "A referral code is already linked to this account")
    code = normalize_code(code)
    referrer = await db.scalar(select(User).where(func.upper(User.referral_code) == code))
    if referrer is None:
        raise AppError(404, "REFERRAL_CODE_INVALID", "That referral code doesn't exist")
    if referrer.id == referee.id:
        raise AppError(400, "REFERRAL_SELF", "You can't use your own referral code")
    referee.referred_by_id = referrer.id
    referral = Referral(referrer_id=referrer.id, referee_id=referee.id,
                        status=ReferralStatus.PENDING, reward_months=1)
    db.add(referral)
    await db.flush()
    return referral


async def _reward(db: AsyncSession, referral: Referral, user: User) -> None:
    """Paying Stripe subscribers get a -$5.99 balance credit; everyone else gets Plus days."""
    from app.services import billing_service  # local import: billing imports this module

    credited = await billing_service.credit_referral_month(
        db, user, idempotency_key=f"referral-{referral.id}-{user.id}"
    )
    if not credited:
        await plans.extend_plus(db, user, referral.reward_months * REWARD_DAYS_PER_MONTH)


async def qualify_referral(db: AsyncSession, referee: User) -> Referral | None:
    """Idempotent: rewards at most once per referee."""
    referral = await db.scalar(
        select(Referral).where(Referral.referee_id == referee.id,
                               Referral.status == ReferralStatus.PENDING)
    )
    if referral is None:
        return None
    referral.status = ReferralStatus.QUALIFIED
    referrer = await db.get(User, referral.referrer_id)
    for user in (referrer, referee):
        if user is not None:
            await _reward(db, referral, user)
    referral.status = ReferralStatus.REWARDED
    await db.flush()
    return referral
