"""Reports (K-3.3) endpoints. Contract stubs (501) until the task lands."""

import uuid

from fastapi import APIRouter, Depends, Path, Response, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED, PUBLIC
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.reports import (
    LandlordReportCreate,
    LandlordReportList,
    LandlordReportOut,
    ReportVerifyResponse,
)

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

PLUS_ONLY = {403: _ERR, **AUTHED}
router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/landlord", response_model=LandlordReportList, responses=PLUS_ONLY)
async def list_reports(_: Auth = Depends(bearer_scheme)) -> LandlordReportList:
    raise _todo("K-3.3")


@router.post("/landlord", response_model=LandlordReportOut, status_code=201,
              responses=PLUS_ONLY)
async def create_report(
    body: LandlordReportCreate, _: Auth = Depends(bearer_scheme)
) -> LandlordReportOut:
    raise _todo("K-3.3")


@router.get("/landlord/{report_id}/pdf", response_class=Response,
             responses={200: {"content": {"application/pdf": {}}}, 404: _ERR, **PLUS_ONLY})
async def report_pdf(report_id: uuid.UUID, _: Auth = Depends(bearer_scheme)) -> Response:
    raise _todo("K-3.3")


@router.delete("/landlord/{report_id}", status_code=204, responses={404: _ERR, **PLUS_ONLY},
                description="Revokes the public verification link.")
async def revoke_report(report_id: uuid.UUID, _: Auth = Depends(bearer_scheme)) -> None:
    raise _todo("K-3.3")


@router.get("/verify/{token}", response_model=ReportVerifyResponse,
             responses={404: _ERR, **PUBLIC})
async def verify_report(token: str = Path(max_length=64)) -> ReportVerifyResponse:
    raise _todo("K-3.3")
