import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

from app.models.enums import Locale, Role, SubscriptionStatus, SubscriptionTier
from app.schemas.common import APIModel


class PlanSummary(APIModel):
    tier: SubscriptionTier = SubscriptionTier.FREE
    status: SubscriptionStatus = SubscriptionStatus.ACTIVE
    current_period_end: datetime | None = None
    is_plus: bool = Field(False, description="True for an active PLUS or CAMPUS_PASS plan")


class UserPublic(APIModel):
    id: uuid.UUID
    email: EmailStr
    name: str
    role: Role
    locale: Locale
    onboarding_done: bool
    referral_code: str
    plan: PlanSummary


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=120)
    locale: Locale = Locale.EN
    referral_code: str | None = Field(None, max_length=16, description="From /signup?ref=CODE")
    campus_code: str | None = Field(None, max_length=32, description="From /signup?campus=CODE")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    """Access token in the body; refresh token is set as an HttpOnly cookie."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int = Field(description="Access token lifetime in seconds")
    user: UserPublic
