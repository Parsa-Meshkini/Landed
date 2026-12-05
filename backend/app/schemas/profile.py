import uuid

from pydantic import BaseModel, EmailStr, Field

from app.models.enums import ArrivalStage, Locale, NewcomerStatus
from app.schemas.auth import PlanSummary
from app.schemas.common import APIModel


class ProfileResponse(APIModel):
    id: uuid.UUID
    email: EmailStr
    name: str
    locale: Locale
    newcomer_status: NewcomerStatus | None
    arrival_stage: ArrivalStage | None
    city: str | None
    onboarding_done: bool
    referral_code: str
    plan: PlanSummary


class ProfileUpdate(BaseModel):
    """Partial update used by the 4-step onboarding wizard and settings page."""

    name: str | None = Field(None, min_length=1, max_length=120)
    locale: Locale | None = None
    newcomer_status: NewcomerStatus | None = None
    arrival_stage: ArrivalStage | None = None
    city: str | None = Field(None, max_length=120)
    onboarding_done: bool | None = None
    campus_code: str | None = Field(None, max_length=32, description="Optional Campus Pass code")
