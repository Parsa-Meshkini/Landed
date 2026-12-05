"""PIPEDA Privacy Center (K-5.3): consents, data export, account deletion."""

from fastapi import APIRouter, Request, Response, status

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED
from app.core.config import get_settings
from app.db.base import utcnow
from app.schemas.privacy import ConsentOut, ConsentUpdate, PrivacyExport
from app.services import auth_service, privacy_service

router = APIRouter(prefix="/privacy", tags=["privacy"])


@router.get("/consents", response_model=ConsentOut, responses=AUTHED)
async def get_consents(user: CurrentUser, db: DB) -> ConsentOut:
    return privacy_service.consent_out(await privacy_service.get_consent(db, user))


@router.patch("/consents", response_model=ConsentOut, responses=AUTHED)
async def update_consents(body: ConsentUpdate, user: CurrentUser, db: DB) -> ConsentOut:
    """Partial update; omitted fields are unchanged."""
    return privacy_service.consent_out(await privacy_service.update_consent(db, user, body))


@router.get("/export", response_model=PrivacyExport, responses=AUTHED)
async def export_data(user: CurrentUser, db: DB, response: Response) -> PrivacyExport:
    """PIPEDA right of access: everything Landed stores about the caller, as a JSON download."""
    export = await privacy_service.build_export(db, user)
    filename = f"landed-export-{utcnow():%Y%m%d}.json"
    response.headers["Content-Disposition"] = f'attachment; filename="{filename}"'
    return export


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT, responses=AUTHED,
               description="Deletes/anonymizes all PII and clears the refresh cookie.")
async def delete_account(
    request: Request, response: Response, user: CurrentUser, db: DB
) -> None:
    """PIPEDA right of erasure. Cancels any paid Stripe subscription (best effort), deletes the
    user and all owned rows, anonymizes partner clicks, and revokes/clears the refresh cookie."""
    await privacy_service.delete_account(db, user)
    await auth_service.logout(request.cookies.get(get_settings().refresh_cookie_name))
    auth_service.clear_refresh_cookie(response)
