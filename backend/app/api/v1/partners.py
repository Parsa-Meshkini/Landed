"""Partners (K-5.1) endpoints. Contract stubs (501) until the task lands."""

import uuid

from fastapi import APIRouter, Depends, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.partners import PartnerClickResponse, PartnerListResponse

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

router = APIRouter(prefix="/partners", tags=["partners"])


@router.get("", response_model=PartnerListResponse, responses=AUTHED)
async def list_partners(_: Auth = Depends(bearer_scheme)) -> PartnerListResponse:
    raise _todo("K-5.1")


@router.post("/{offer_id}/click", response_model=PartnerClickResponse,
               responses={404: _ERR, **AUTHED})
async def partner_click(
    offer_id: uuid.UUID, _: Auth = Depends(bearer_scheme)
) -> PartnerClickResponse:
    raise _todo("K-5.1")
