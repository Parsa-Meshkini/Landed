from pydantic import BaseModel, Field

from app.models.enums import ArrivalStage, Locale, NewcomerStatus
from app.schemas.auth import User

# GET/PATCH /profile return the same object as /auth/me.
ProfileResponse = User


class ProfileUpdate(BaseModel):
    """Partial update used by the 4-step onboarding wizard and the settings page."""

    name: str | None = Field(None, min_length=1, max_length=120)
    locale: Locale | None = None
    newcomer_status: NewcomerStatus | None = None
    arrival_stage: ArrivalStage | None = None
    city: str | None = Field(None, max_length=120)
    onboarding_done: bool | None = None
    campus_code: str | None = Field(None, max_length=32, description="Redeem a Campus Pass code")
    referral_code: str | None = Field(
        None, max_length=16, description="Attach a friend's referral code (once)"
    )
