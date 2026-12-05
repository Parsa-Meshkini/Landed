"""Profile & onboarding updates (K-1.2)."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User
from app.schemas.profile import ProfileUpdate
from app.services import campus_pass, referral_service

_SIMPLE_FIELDS = ("name", "locale", "newcomer_status", "arrival_stage", "city", "onboarding_done")


async def update_profile(db: AsyncSession, user: User, body: ProfileUpdate) -> User:
    changes = body.model_dump(exclude_unset=True)
    for field in _SIMPLE_FIELDS:
        if field in changes and changes[field] is not None:
            value = changes[field]
            setattr(user, field, value.strip() if isinstance(value, str) and field in (
                "name", "city") else value)
    # Optional onboarding step 4 — validated in the same transaction (all-or-nothing).
    if body.referral_code:
        await referral_service.attach_referral(db, user, body.referral_code)
    if body.campus_code:
        await campus_pass.redeem(db, user, body.campus_code)
    await db.commit()
    await db.refresh(user)
    return user
