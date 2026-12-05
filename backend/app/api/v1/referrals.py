"""Referrals hub (K-4.3): "Give a month, get a month"."""

from fastapi import APIRouter

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED
from app.schemas.referrals import ReferralSummary
from app.services import referral_summary

router = APIRouter(prefix="/referrals", tags=["referrals"])


@router.get("", response_model=ReferralSummary, responses=AUTHED)
async def get_referrals(user: CurrentUser, db: DB) -> ReferralSummary:
    """Your referral code, share link and referees (names masked, e.g. "Aisha K.")."""
    return await referral_summary.get_summary(db, user)
