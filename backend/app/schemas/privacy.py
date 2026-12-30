from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.schemas.auth import PlanSummary
from app.schemas.budget import BudgetEntryOut
from app.schemas.common import APIModel
from app.schemas.credit import CreditAccountOut, CreditPaymentOut
from app.schemas.profile import ProfileResponse
from app.schemas.referrals import ReferralEntry
from app.schemas.reports import LandlordReportOut


class ConsentOut(APIModel):
    analytics_opt_in: bool
    partner_offers_opt_in: bool
    email_reminders: bool
    updated_at: datetime


class ConsentUpdate(BaseModel):
    analytics_opt_in: bool | None = None
    partner_offers_opt_in: bool | None = None
    email_reminders: bool | None = None


class ChecklistProgressExport(BaseModel):
    item_slug: str
    completed: bool
    completed_at: datetime | None
    notes: str | None


class LessonProgressExport(BaseModel):
    lesson_slug: str
    completed: bool
    quiz_score: int | None
    completed_at: datetime | None


class PartnerClickExport(BaseModel):
    partner_name: str
    clicked_at: datetime


class PrivacyExport(BaseModel):
    """PIPEDA right-of-access archive of everything Landed stores about the user."""

    exported_at: datetime
    profile: ProfileResponse
    plan: PlanSummary
    consents: ConsentOut
    checklist_progress: list[ChecklistProgressExport]
    lesson_progress: list[LessonProgressExport]
    credit_accounts: list[CreditAccountOut]
    credit_payments: list[CreditPaymentOut]
    landlord_reports: list[LandlordReportOut]
    budget_entries: list[BudgetEntryOut]
    referrals: list[ReferralEntry]
    partner_clicks: list[PartnerClickExport]


SubscriptionCancellation = Literal["none", "confirmed", "pending"]


class AccountDeleted(BaseModel):
    subscription_cancellation: SubscriptionCancellation
