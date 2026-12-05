"""Budget (K-4.1) endpoints. Contract stubs (501) until the task lands."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.budget import BudgetEntryCreate, BudgetEntryOut, BudgetSummary
from app.schemas.common import YearMonth

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

router = APIRouter(prefix="/budget", tags=["budget"])


@router.get("", response_model=BudgetSummary, responses=AUTHED)
async def get_budget(
    month: YearMonth | None = Query(None, description="Defaults to the current month"),
    _: Auth = Depends(bearer_scheme),
) -> BudgetSummary:
    raise _todo("K-4.1")


@router.post("", response_model=BudgetEntryOut, status_code=201, responses=AUTHED)
async def add_budget_entry(
    body: BudgetEntryCreate, _: Auth = Depends(bearer_scheme)
) -> BudgetEntryOut:
    raise _todo("K-4.1")


@router.delete("/{entry_id}", status_code=204, responses={404: _ERR, **AUTHED})
async def delete_budget_entry(entry_id: uuid.UUID, _: Auth = Depends(bearer_scheme)) -> None:
    raise _todo("K-4.1")
