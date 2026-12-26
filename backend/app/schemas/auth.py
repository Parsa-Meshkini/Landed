import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

from app.models.enums import (
    ArrivalStage,
    Locale,
    NewcomerStatus,
    Role,
    SubscriptionStatus,
    SubscriptionTier,
)
from app.schemas.common import APIModel


class PlanSummary(APIModel):
    tier: SubscriptionTier = Field(
        SubscriptionTier.FREE, description="Effective tier (an expired trial reads as FREE)"
    )
    status: SubscriptionStatus = SubscriptionStatus.ACTIVE
    current_period_end: datetime | None = None
    is_plus: bool = Field(False, description="True for an active PLUS or CAMPUS_PASS plan")
    cancel_at_period_end: bool = False


class User(APIModel):
    """Returned by /auth/me, /profile, register, login and refresh."""

    id: uuid.UUID
    email: EmailStr
    name: str
    role: Role
    locale: Locale
    newcomer_status: NewcomerStatus | None
    arrival_stage: ArrivalStage | None
    city: str | None
    onboarding_done: bool
    referral_code: str
    tier: SubscriptionTier = Field(description="Shortcut for plan.tier, for UI gating")
    plan: PlanSummary
    created_at: datetime


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=120)
    locale: Locale = Locale.EN
    referral_code: str | None = Field(None, max_length=16, description="From /signup?ref=CODE")
    campus_code: str | None = Field(None, max_length=32, description="From /signup?campus=CODE")


class LoginRequest(BaseModel):
    # Not EmailStr: format rules belong to registration; login just looks the address up.
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ChangeEmailRequest(BaseModel):
    current_password: str = Field(max_length=128)
    new_email: EmailStr = Field(max_length=320)


class ConfirmEmailRequest(BaseModel):
    token: str = Field(min_length=20, max_length=200)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=20, max_length=200)
    new_password: str = Field(min_length=8, max_length=128)


class TokenResponse(BaseModel):
    """Access token in the body; the refresh token is set as an HttpOnly cookie."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int = Field(description="Access token lifetime in seconds")
    user: User
