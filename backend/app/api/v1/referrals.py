"""Referrals (K-4.3) endpoints. Contract stubs (501) until the task lands."""


from fastapi import APIRouter, Depends, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED
from app.core.errors import AppError
from app.schemas.referrals import ReferralSummary

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

router = APIRouter(prefix="/referrals", tags=["referrals"])


@router.get("", response_model=ReferralSummary, responses=AUTHED)
async def get_referrals(_: Auth = Depends(bearer_scheme)) -> ReferralSummary:
    raise _todo("K-4.3")
