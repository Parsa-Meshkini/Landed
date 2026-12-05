"""Budget Planner (K-4.1): monthly income/expense entries, aggregation and category totals."""

import uuid
from collections import defaultdict

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.base import utcnow
from app.models import User
from app.models.enums import BudgetEntryType
from app.models.finance import BudgetEntry
from app.schemas.budget import (
    BudgetCategory,
    BudgetEntryCreate,
    BudgetEntryOut,
    BudgetSummary,
    CategoryTotal,
)
from app.services.plans import _aware

# INCOME entries may only be filed under these categories.
_INCOME_CATEGORIES = (BudgetCategory.INCOME, BudgetCategory.SAVINGS)


def current_month() -> str:
    return utcnow().strftime("%Y-%m")


def entry_out(entry: BudgetEntry) -> BudgetEntryOut:
    out = BudgetEntryOut.model_validate(entry)
    out.created_at = _aware(entry.created_at)
    return out


def _validate(body: BudgetEntryCreate) -> None:
    if body.category == BudgetCategory.INCOME and body.entry_type != BudgetEntryType.INCOME:
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "INVALID_BUDGET_ENTRY",
                       "The INCOME category requires entry_type INCOME")
    if body.entry_type == BudgetEntryType.INCOME and body.category not in _INCOME_CATEGORIES:
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "INVALID_BUDGET_ENTRY",
                       "INCOME entries must use the INCOME or SAVINGS category")


async def get_summary(db: AsyncSession, user: User, month: str | None) -> BudgetSummary:
    month = month or current_month()
    entries = list(await db.scalars(
        select(BudgetEntry)
        .where(BudgetEntry.user_id == user.id, BudgetEntry.month == month)
        .order_by(BudgetEntry.created_at.desc(), BudgetEntry.id.desc())
    ))
    income = sum(e.amount_cents for e in entries if e.entry_type == BudgetEntryType.INCOME)
    expense = sum(e.amount_cents for e in entries if e.entry_type == BudgetEntryType.EXPENSE)
    net = income - expense
    totals: dict[tuple[str, BudgetEntryType], int] = defaultdict(int)
    for e in entries:
        totals[(e.category, e.entry_type)] += e.amount_cents
    categories = sorted(
        (CategoryTotal(category=BudgetCategory(c), entry_type=t, total_cents=v)
         for (c, t), v in totals.items()),
        key=lambda ct: (-ct.total_cents, ct.category.value, ct.entry_type.value),
    )
    return BudgetSummary(
        month=month,
        income_cents=income,
        expense_cents=expense,
        net_cents=net,
        savings_rate=round(net / income, 4) if income else 0.0,
        categories=categories,
        entries=[entry_out(e) for e in entries],
    )


async def add_entry(db: AsyncSession, user: User, body: BudgetEntryCreate) -> BudgetEntry:
    _validate(body)
    entry = BudgetEntry(
        user_id=user.id, month=body.month, category=body.category.value,
        entry_type=body.entry_type, amount_cents=body.amount_cents,
        label=body.label.strip() or None if body.label else None,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry


async def delete_entry(db: AsyncSession, user: User, entry_id: uuid.UUID) -> None:
    entry = await db.scalar(
        select(BudgetEntry).where(BudgetEntry.id == entry_id, BudgetEntry.user_id == user.id)
    )
    if entry is None:
        raise AppError(status.HTTP_404_NOT_FOUND, "BUDGET_ENTRY_NOT_FOUND",
                       "Budget entry not found")
    await db.delete(entry)
    await db.commit()
