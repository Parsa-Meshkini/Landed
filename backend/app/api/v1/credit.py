"""Credit (K-3.2) endpoints. Contract stubs (501) until the task lands."""

import uuid

from fastapi import APIRouter, Depends, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.credit import (
    CreditAccountCreate,
    CreditAccountOut,
    CreditAccountUpdate,
    CreditOverview,
    CreditPaymentCreate,
    CreditPaymentOut,
)

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

PLUS_ONLY = {403: _ERR, **AUTHED}
router = APIRouter(prefix="/credit", tags=["credit"])



@router.get("/overview", response_model=CreditOverview, responses=AUTHED,
            description="Free users receive `preview: true` with sample data.")
async def credit_overview(_: Auth = Depends(bearer_scheme)) -> CreditOverview:
    raise _todo("K-3.2")


@router.post("/accounts", response_model=CreditAccountOut, status_code=201, responses=PLUS_ONLY)
async def create_credit_account(
    body: CreditAccountCreate, _: Auth = Depends(bearer_scheme)
) -> CreditAccountOut:
    raise _todo("K-3.2")


@router.patch("/accounts/{account_id}", response_model=CreditAccountOut,
              responses={404: _ERR, **PLUS_ONLY})
async def update_credit_account(
    account_id: uuid.UUID, body: CreditAccountUpdate, _: Auth = Depends(bearer_scheme)
) -> CreditAccountOut:
    raise _todo("K-3.2")


@router.post("/payments", response_model=CreditPaymentOut, status_code=201,
             responses={404: _ERR, 409: _ERR, **PLUS_ONLY})
async def log_credit_payment(
    body: CreditPaymentCreate, _: Auth = Depends(bearer_scheme)
) -> CreditPaymentOut:
    raise _todo("K-3.2")
