"""Vetted partner offers & click attribution (K-5.1)."""

import uuid

from fastapi import APIRouter, Query

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED, ERR
from app.models.enums import PartnerCategory
from app.schemas.partners import PartnerClickResponse, PartnerListResponse, PartnerOfferOut
from app.services import partner_service

router = APIRouter(prefix="/partners", tags=["partners"])


@router.get("", response_model=PartnerListResponse, responses=AUTHED)
async def list_partners(
    user: CurrentUser,
    db: DB,
    category: PartnerCategory | None = Query(None, description="Filter by partner category"),
) -> PartnerListResponse:
    """Active offers only, featured first then by name. Every offer is `sponsored`."""
    offers = await partner_service.list_offers(db, category)
    return PartnerListResponse(offers=[PartnerOfferOut.model_validate(o) for o in offers])


@router.post("/{offer_id}/click", response_model=PartnerClickResponse,
             responses={404: ERR, **AUTHED})
async def partner_click(offer_id: uuid.UUID, user: CurrentUser, db: DB) -> PartnerClickResponse:
    """Logs a click (anonymous unless the user consented to analytics or partner offers) and
    returns the offer URL to open. `PARTNER_NOT_FOUND` (404) for unknown/inactive offers."""
    click, offer = await partner_service.record_click(db, user, offer_id)
    return PartnerClickResponse(click_id=click.id, redirect_url=offer.cta_url)
