"""Billing (K-4.2 / K-4.3) endpoints. Contract stubs (501) until the task lands."""


from fastapi import APIRouter, Depends, Request, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED, PUBLIC
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.billing import (
    CampusPassRedeemRequest,
    CampusPassRedeemResponse,
    CheckoutResponse,
    PortalResponse,
    WebhookAck,
)

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

router = APIRouter(prefix="/billing", tags=["billing"])


@router.post("/checkout", response_model=CheckoutResponse, responses={409: _ERR, **AUTHED})
async def checkout(_: Auth = Depends(bearer_scheme)) -> CheckoutResponse:
    raise _todo("K-4.2")


@router.post("/portal", response_model=PortalResponse, responses={404: _ERR, **AUTHED})
async def portal(_: Auth = Depends(bearer_scheme)) -> PortalResponse:
    raise _todo("K-4.2")


@router.post("/webhook", response_model=WebhookAck, responses={400: _ERR, **PUBLIC},
              description="Stripe webhook; verified via the `stripe-signature` header.")
async def webhook(request: Request) -> WebhookAck:
    raise _todo("K-4.2")


@router.post("/campus-pass", response_model=CampusPassRedeemResponse,
              responses={404: _ERR, 409: _ERR, 429: _ERR, **AUTHED})
async def redeem_campus_pass(
    body: CampusPassRedeemRequest, _: Auth = Depends(bearer_scheme)
) -> CampusPassRedeemResponse:
    raise _todo("K-4.3")
