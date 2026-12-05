"""Budget Planner (K-4.1): monthly income/expense entries with net savings & category totals."""

import uuid

from fastapi import APIRouter, Query

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.schemas.budget import BudgetEntryCreate, BudgetEntryOut, BudgetSummary
from app.schemas.common import YearMonth
from app.services import budget_service

router = APIRouter(prefix="/budget", tags=["budget"])


@router.get("", response_model=BudgetSummary, responses=AUTHED)
async def get_budget(
    user: CurrentUser,
    db: DB,
    month: YearMonth | None = Query(None, description="Defaults to the current month"),
) -> BudgetSummary:
    return await budget_service.get_summary(db, user, month)


@router.post("", response_model=BudgetEntryOut, status_code=201, responses=AUTHED)
async def add_budget_entry(body: BudgetEntryCreate, user: CurrentUser, db: DB) -> BudgetEntryOut:
    """`INVALID_BUDGET_ENTRY` (422) when category and entry_type disagree (the INCOME category
    needs entry_type INCOME; INCOME entries need category INCOME or SAVINGS)."""
    entry = await budget_service.add_entry(db, user, body)
    return budget_service.entry_out(entry)


@router.delete("/{entry_id}", status_code=204, responses={404: _ERR, **AUTHED})
async def delete_budget_entry(entry_id: uuid.UUID, user: CurrentUser, db: DB) -> None:
    """`BUDGET_ENTRY_NOT_FOUND` (404) if the entry doesn't exist or belongs to another user."""
    await budget_service.delete_entry(db, user, entry_id)
