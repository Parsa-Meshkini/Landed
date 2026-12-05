import uuid

from pydantic import BaseModel

from app.models.enums import PartnerCategory
from app.schemas.common import APIModel


class PartnerOfferOut(APIModel):
    id: uuid.UUID
    name: str
    category: PartnerCategory
    tagline_key: str
    cta_url: str
    featured: bool
    sponsored: bool = True


class PartnerListResponse(BaseModel):
    offers: list[PartnerOfferOut]


class PartnerClickResponse(BaseModel):
    click_id: uuid.UUID
    redirect_url: str
