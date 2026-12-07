"""Billing: Stripe Checkout / Portal / Webhook (K-4.2) and Campus Pass redemption (K-4.3)."""

from fastapi import APIRouter, Depends, Request

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED, PUBLIC
from app.api.responses import ERR as _ERR
from app.core.config import get_settings
from app.core.rate_limit import client_ip, rate_limit
from app.core.security import InvalidToken, decode_token
from app.schemas.billing import (
    CampusPassRedeemRequest,
    CampusPassRedeemResponse,
    CheckoutResponse,
    PortalResponse,
    WebhookAck,
)
from app.services import billing_service, campus_pass, plans

router = APIRouter(prefix="/billing", tags=["billing"])

def _campus_pass_key(request: Request) -> str:
    """Per signed-in user, so a room redeeming codes does not share one hourly bucket."""
    header = request.headers.get("authorization", "")
    if header.lower().startswith("bearer "):
        try:
            return str(decode_token(header.split(" ", 1)[1].strip(), "access").user_id)
        except InvalidToken:
            pass
    return client_ip(request)


_campus_pass_limit = rate_limit(
    "campus-pass",
    lambda: get_settings().rate_limit_campus_pass_per_hour,
    3600,
    identity=_campus_pass_key,
)


@router.post("/checkout", response_model=CheckoutResponse,
             responses={409: _ERR, 503: _ERR, **AUTHED})
async def checkout(user: CurrentUser, db: DB) -> CheckoutResponse:
    """Start a Landed Plus ($5.99/mo CAD) Stripe Checkout. `ALREADY_SUBSCRIBED` (409),
    `BILLING_NOT_CONFIGURED` (503)."""
    return CheckoutResponse(url=await billing_service.create_checkout_session(db, user))


@router.post("/portal", response_model=PortalResponse,
             responses={404: _ERR, 503: _ERR, **AUTHED})
async def portal(user: CurrentUser, db: DB) -> PortalResponse:
    """Open the Stripe Customer Portal. `NO_BILLING_ACCOUNT` (404),
    `BILLING_NOT_CONFIGURED` (503)."""
    return PortalResponse(url=await billing_service.create_portal_session(db, user))


@router.post("/webhook", response_model=WebhookAck,
             responses={400: _ERR, 503: _ERR, **PUBLIC},
             description="Stripe webhook; verified via the `stripe-signature` header.")
async def webhook(request: Request, db: DB) -> WebhookAck:
    event = billing_service.verify_event(await request.body(),
                                         request.headers.get("stripe-signature"))
    if await billing_service.handle_event(db, event):
        await db.commit()
    return WebhookAck(received=True)


@router.post("/campus-pass", response_model=CampusPassRedeemResponse,
             responses={404: _ERR, 409: _ERR, 429: _ERR, **AUTHED},
             dependencies=[Depends(_campus_pass_limit)])
async def redeem_campus_pass(
    body: CampusPassRedeemRequest, user: CurrentUser, db: DB
) -> CampusPassRedeemResponse:
    """Redeem a school orientation code for 90 days of Plus. `CAMPUS_CODE_INVALID` (404),
    `CAMPUS_CODE_UNAVAILABLE` / `CAMPUS_PASS_ALREADY_USED` / `ALREADY_PLUS` (409),
    `RATE_LIMITED` (429)."""
    campus, sub = await campus_pass.redeem(db, user, body.code)
    await db.commit()
    plan = plans.plan_summary(sub)
    return CampusPassRedeemResponse(
        school_name=campus.school_name,
        trial_ends_at=plans._aware(sub.current_period_end),
        plan=plan,
    )
