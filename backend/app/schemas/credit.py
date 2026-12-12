import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.models.enums import CreditAccountType, PaymentStatus, ReadinessTier
from app.schemas.common import APIModel, YearMonth

BUREAU_BADGE = (
    "Not reported to credit bureaus yet: payments are logged in Landed and not sent to Equifax "
    "or TransUnion"
)


class CreditAccountCreate(BaseModel):
    type: CreditAccountType
    provider_name: str = Field(min_length=1, max_length=80, examples=["Fido"])
    monthly_amount_cents: int = Field(ge=100, le=100_000, examples=[4500])
    billing_day: int = Field(ge=1, le=28)


class CreditAccountUpdate(BaseModel):
    provider_name: str | None = Field(None, min_length=1, max_length=80)
    monthly_amount_cents: int | None = Field(None, ge=100, le=100_000)
    billing_day: int | None = Field(None, ge=1, le=28)
    active: bool | None = None


class CreditAccountOut(APIModel):
    id: uuid.UUID
    type: CreditAccountType
    provider_name: str
    monthly_amount_cents: int
    billing_day: int
    active: bool
    started_at: datetime


class CreditPaymentCreate(BaseModel):
    credit_account_id: uuid.UUID
    period_month: YearMonth
    amount_cents: int = Field(ge=0, le=100_000)
    status: Literal[PaymentStatus.ON_TIME, PaymentStatus.LATE] = PaymentStatus.ON_TIME


class CreditPaymentOut(APIModel):
    id: uuid.UUID
    credit_account_id: uuid.UUID
    period_month: str
    amount_cents: int
    status: PaymentStatus
    reported_to_bureau: bool
    reported_at: datetime | None
    created_at: datetime


class TrajectoryPoint(BaseModel):
    month_index: int = Field(ge=0, description="Months since the first tracked payment")
    period_month: str
    tier: ReadinessTier
    score_range: tuple[int, int] | None
    projected: bool = Field(description="True for future months (projection)")


class ReadinessFactor(BaseModel):
    key: Literal["on_time_streak", "reported_tradelines", "utilization_health", "file_age"]
    label_key: str
    impact: Literal["positive", "neutral", "negative"]
    value: str


class CreditOverview(BaseModel):
    is_plus: bool
    preview: bool = Field(description="True when a Free user sees sample data (read-only)")
    readiness_tier: ReadinessTier
    score_range: tuple[int, int] | None = Field(
        description="Estimated [low, high] score on the 300–900 scale; null with no file"
    )
    on_time_streak_months: int
    reported_months: int
    on_time_rate: float = Field(ge=0, le=1)
    accounts: list[CreditAccountOut]
    recent_payments: list[CreditPaymentOut]
    trajectory: list[TrajectoryPoint]
    factors: list[ReadinessFactor]
    bureau_badge: str = BUREAU_BADGE
