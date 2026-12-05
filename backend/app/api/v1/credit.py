"""Credit Builder (K-3.2): Free users get a read-only sample; writes need Landed Plus."""

import uuid

from fastapi import APIRouter

from app.api.deps import DB, CurrentUser, PlusUser
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.schemas.credit import (
    CreditAccountCreate,
    CreditAccountOut,
    CreditAccountUpdate,
    CreditOverview,
    CreditPaymentCreate,
    CreditPaymentOut,
)
from app.services import credit_service

PLUS_ONLY = {403: _ERR, **AUTHED}
router = APIRouter(prefix="/credit", tags=["credit"])


@router.get("/overview", response_model=CreditOverview, responses=AUTHED,
            description="Free users receive `preview: true` with sample data.")
async def credit_overview(user: CurrentUser, db: DB) -> CreditOverview:
    return await credit_service.overview(db, user)


@router.post("/accounts", response_model=CreditAccountOut, status_code=201,
             responses=PLUS_ONLY)
async def create_credit_account(
    body: CreditAccountCreate, user: PlusUser, db: DB
) -> CreditAccountOut:
    """Errors: `UNSUPPORTED_CARRIER` (PHONE_BILL provider not a supported Canadian carrier),
    `INVALID_SECURED_AMOUNT` (SECURED_LINE outside $25–$100/mo) — both 422."""
    return await credit_service.create_account(db, user, body)


@router.patch("/accounts/{account_id}", response_model=CreditAccountOut,
              responses={404: _ERR, **PLUS_ONLY})
async def update_credit_account(
    account_id: uuid.UUID, body: CreditAccountUpdate, user: PlusUser, db: DB
) -> CreditAccountOut:
    """Errors: `CREDIT_ACCOUNT_NOT_FOUND` (404), `UNSUPPORTED_CARRIER` /
    `INVALID_SECURED_AMOUNT` (422)."""
    return await credit_service.update_account(db, user, account_id, body)


@router.post("/payments", response_model=CreditPaymentOut, status_code=201,
             responses={404: _ERR, 409: _ERR, **PLUS_ONLY})
async def log_credit_payment(
    body: CreditPaymentCreate, user: PlusUser, db: DB
) -> CreditPaymentOut:
    """Logs a monthly check-in (simulated bureau reporting). Errors:
    `CREDIT_ACCOUNT_NOT_FOUND` (404), `PAYMENT_ALREADY_LOGGED` / `CREDIT_ACCOUNT_INACTIVE`
    (409), `INVALID_PERIOD` (422, future month)."""
    return await credit_service.log_payment(db, user, body)
