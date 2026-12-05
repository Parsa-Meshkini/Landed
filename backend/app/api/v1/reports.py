"""Landlord Credit Progress Reports (K-3.3). `/landlord*` needs Plus; `/verify` is public."""

import uuid

from fastapi import APIRouter, Path, Response

from app.api.deps import DB, CurrentUser, PlusUser
from app.api.responses import AUTHED, PUBLIC
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.reports import (
    LandlordReportCreate,
    LandlordReportList,
    LandlordReportOut,
    ReportVerifyResponse,
)
from app.services import report_service

PLUS_ONLY = {403: _ERR, **AUTHED}
router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/landlord", response_model=LandlordReportList, responses=AUTHED)
async def list_reports(user: CurrentUser, db: DB) -> LandlordReportList:
    """Available on every plan, so users can always see and revoke their shared links."""
    return LandlordReportList(reports=await report_service.list_reports(db, user))


@router.post("/landlord", response_model=LandlordReportOut, status_code=201,
             responses=PLUS_ONLY)
async def create_report(
    body: LandlordReportCreate, user: PlusUser, db: DB
) -> LandlordReportOut:
    """Freezes the current credit progress into a snapshot with a verification ID and a
    public verify link that expires after 7 or 30 days."""
    return await report_service.create_report(db, user, body.expires_in_days)


@router.get("/landlord/{report_id}/pdf", response_class=Response,
            responses={200: {"content": {"application/pdf": {}}}, 404: _ERR, **PLUS_ONLY})
async def report_pdf(report_id: uuid.UUID, user: PlusUser, db: DB) -> Response:
    """Errors: `REPORT_NOT_FOUND` (404)."""
    report = await report_service.get_report(db, user, report_id)
    return Response(
        content=report_service.render_pdf(report),
        media_type="application/pdf",
        headers={
            "Content-Disposition":
                f'attachment; filename="{report_service.pdf_filename(report)}"',
            "Cache-Control": "private, no-store",
        },
    )


@router.delete("/landlord/{report_id}", status_code=204, responses={404: _ERR, **AUTHED},
               description="Revokes the public verification link.")
async def revoke_report(report_id: uuid.UUID, user: CurrentUser, db: DB) -> None:
    """Idempotent. Errors: `REPORT_NOT_FOUND` (404)."""
    await report_service.revoke_report(db, user, report_id)


@router.get("/verify/{token}", response_model=ReportVerifyResponse,
            responses={404: _ERR, **PUBLIC})
async def verify_report(
    db: DB, response: Response, token: str = Path(max_length=64)
) -> ReportVerifyResponse:
    """Public (no auth). Unknown token → 404 `REPORT_NOT_FOUND`; revoked/expired reports
    return their status with `snapshot: null`."""
    response.headers["Cache-Control"] = "no-store"
    try:
        return await report_service.verify(db, token)
    except AppError as exc:
        exc.headers = {**(exc.headers or {}), "Cache-Control": "no-store"}
        raise
