import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class KpiMetric(BaseModel):
    key: Literal["signups", "plus_conversion", "day90_retention", "active_partners"]
    label: str
    value: float
    target: float
    unit: Literal["count", "percent"]
    progress_percent: float


class CampusPassBreakdown(BaseModel):
    code: str
    school_name: str
    used_count: int
    active: bool
    expires_at: datetime | None = None
    status: Literal["active", "retired", "expired"]


class ReferralBreakdown(BaseModel):
    pending: int
    qualified: int
    rewarded: int


class PartnerClickCount(BaseModel):
    offer_id: uuid.UUID
    name: str
    clicks: int


class AdminKpis(BaseModel):
    """Group 9 Year-1 SMART KPIs."""

    generated_at: datetime
    kpis: list[KpiMetric]
    campus_pass: list[CampusPassBreakdown]
    referrals: ReferralBreakdown
    partner_clicks: list[PartnerClickCount]
