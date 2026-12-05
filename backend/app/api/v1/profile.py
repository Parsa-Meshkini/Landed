"""Profile & onboarding (K-1.2)."""

from fastapi import APIRouter

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED, ERR
from app.schemas.profile import ProfileResponse, ProfileUpdate
from app.services import plans, profile_service

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("", response_model=ProfileResponse, responses=AUTHED)
async def get_profile(user: CurrentUser, db: DB) -> ProfileResponse:
    return await plans.user_out(db, user)


@router.patch("", response_model=ProfileResponse,
              responses={400: ERR, 404: ERR, 409: ERR, **AUTHED})
async def update_profile(body: ProfileUpdate, user: CurrentUser, db: DB) -> ProfileResponse:
    """Partial update for the onboarding wizard. Optional `campus_code` / `referral_code`
    errors: `CAMPUS_CODE_INVALID`/`REFERRAL_CODE_INVALID` (404), `CAMPUS_CODE_UNAVAILABLE`/
    `CAMPUS_PASS_ALREADY_USED`/`ALREADY_REFERRED` (409), `REFERRAL_SELF` (400)."""
    user = await profile_service.update_profile(db, user, body)
    return await plans.user_out(db, user)
