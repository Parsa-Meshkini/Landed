"""Referrals hub summary (K-4.3): share link, counts and a privacy-masked referee list."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models import Referral, User
from app.models.enums import ReferralStatus
from app.schemas.referrals import ReferralEntry, ReferralSummary
from app.services.plans import _aware

_QUALIFIED = (ReferralStatus.QUALIFIED, ReferralStatus.REWARDED)


def mask_name(name: str | None) -> str:
    """Mask to first name + last initial ("Aisha Khan" -> "Aisha K.") for privacy."""
    parts = (name or "").split()
    if not parts:
        return "Landed member"
    if len(parts) == 1:
        return parts[0]
    return f"{parts[0]} {parts[-1][0].upper()}."


async def get_summary(db: AsyncSession, user: User) -> ReferralSummary:
    rows = (await db.execute(
        select(Referral, User.name)
        .join(User, User.id == Referral.referee_id)
        .where(Referral.referrer_id == user.id)
        .order_by(Referral.created_at.desc(), Referral.id.desc())
    )).all()
    entries = [
        ReferralEntry(id=r.id, referee_display_name=mask_name(name), status=r.status,
                      reward_months=r.reward_months, created_at=_aware(r.created_at))
        for r, name in rows
    ]
    base = get_settings().frontend_url.rstrip("/")
    return ReferralSummary(
        referral_code=user.referral_code,
        share_url=f"{base}/signup?ref={user.referral_code}",
        total_referred=len(entries),
        qualified=sum(1 for e in entries if e.status in _QUALIFIED),
        rewarded_months=sum(e.reward_months for e in entries
                            if e.status == ReferralStatus.REWARDED),
        referrals=entries,
    )
