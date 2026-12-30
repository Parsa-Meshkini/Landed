"""PIPEDA Privacy Center (K-5.3): consents, data export, account deletion."""

from fastapi import APIRouter, Request, Response

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED
from app.core.config import get_settings
from app.db.base import utcnow
from app.schemas.privacy import AccountDeleted, ConsentOut, ConsentUpdate, PrivacyExport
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


@router.delete("/account", response_model=AccountDeleted, responses=AUTHED,
               description="Deletes/anonymizes all PII and clears the refresh cookie. "
               "`subscription_cancellation` is `none` (nothing to cancel), `confirmed` by Stripe, "
               "or `pending` (not confirmed yet, retried automatically).")
async def delete_account(
    request: Request, response: Response, user: CurrentUser, db: DB
) -> AccountDeleted:
    """PIPEDA right of erasure. Deletes the user and all owned rows, cancels any paid Stripe
    subscription (retried in the background until Stripe confirms), anonymizes partner clicks,
    and revokes/clears the refresh cookie."""
    cancellation = await privacy_service.delete_account(db, user)
    await auth_service.logout(request.cookies.get(get_settings().refresh_cookie_name))
    auth_service.clear_refresh_cookie(response)
    return AccountDeleted(subscription_cancellation=cancellation)
