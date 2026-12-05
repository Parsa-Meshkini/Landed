import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.enums import ReferralStatus
from app.schemas.common import APIModel


class ReferralEntry(APIModel):
    id: uuid.UUID
    referee_display_name: str
    status: ReferralStatus
    reward_months: int
    created_at: datetime


class ReferralSummary(BaseModel):
    referral_code: str
    share_url: str
    total_referred: int
    qualified: int
    rewarded_months: int
    referrals: list[ReferralEntry]
