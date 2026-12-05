"""Vetted partner offers & click attribution (K-5.1).

PIPEDA: every click is recorded (B2B attribution counts), but the user id is only linked
when the user opted in to analytics or partner offers; otherwise the click is anonymous.
"""

import uuid

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models import ConsentPreference, PartnerClick, PartnerOffer, User
from app.models.enums import PartnerCategory


async def list_offers(
    db: AsyncSession, category: PartnerCategory | None = None
) -> list[PartnerOffer]:
    stmt = select(PartnerOffer).where(PartnerOffer.active.is_(True))
    if category is not None:
        stmt = stmt.where(PartnerOffer.category == category)
    stmt = stmt.order_by(PartnerOffer.featured.desc(), PartnerOffer.name)
    return list((await db.scalars(stmt)).all())


async def _may_attribute(db: AsyncSession, user: User) -> bool:
    consent = await db.scalar(
        select(ConsentPreference).where(ConsentPreference.user_id == user.id)
    )
    return bool(consent and (consent.analytics_opt_in or consent.partner_offers_opt_in))


async def record_click(
    db: AsyncSession, user: User, offer_id: uuid.UUID
) -> tuple[PartnerClick, PartnerOffer]:
    offer = await db.get(PartnerOffer, offer_id)
    if offer is None or not offer.active:
        raise AppError(status.HTTP_404_NOT_FOUND, "PARTNER_NOT_FOUND",
                       "That partner offer doesn't exist or is no longer available")
    click = PartnerClick(
        offer_id=offer.id,
        user_id=user.id if await _may_attribute(db, user) else None,
    )
    db.add(click)
    await db.commit()
    return click, offer
