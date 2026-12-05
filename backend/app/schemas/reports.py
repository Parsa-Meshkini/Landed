import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.models.enums import CreditAccountType, ReadinessTier
from app.schemas.common import APIModel

ReportStatus = Literal["ACTIVE", "EXPIRED", "REVOKED"]


class LandlordReportCreate(BaseModel):
    expires_in_days: Literal[7, 30] = 30


class ReportAccountLine(BaseModel):
    type: CreditAccountType
    provider_name: str
    months_reported: int
    months_on_time: int


class ReportSnapshot(BaseModel):
    """Frozen at generation time; what the landlord sees."""

    full_name: str
    generated_at: datetime
    verification_id: str
    readiness_tier: ReadinessTier
    months_on_time: int
    total_payments: int
    on_time_rate: float
    accounts: list[ReportAccountLine]
    on_time_streak_months: int = 0


class LandlordReportOut(APIModel):
    id: uuid.UUID
    verify_token: str
    verify_url: str
    status: ReportStatus
    created_at: datetime
    expires_at: datetime
    revoked_at: datetime | None
    snapshot: ReportSnapshot


class LandlordReportList(BaseModel):
    reports: list[LandlordReportOut]


class ReportVerifyResponse(BaseModel):
    """Public — no auth. `snapshot` is null unless status is VALID."""

    status: Literal["VALID", "EXPIRED", "REVOKED"]
    verification_id: str
    expires_at: datetime
    snapshot: ReportSnapshot | None
