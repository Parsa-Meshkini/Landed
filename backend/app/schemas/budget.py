import uuid
from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, Field

from app.models.enums import BudgetEntryType
from app.schemas.common import APIModel, YearMonth


class BudgetCategory(StrEnum):
    INCOME = "INCOME"
    SAVINGS = "SAVINGS"
    RENT = "RENT"
    PHONE = "PHONE"
    GROCERIES = "GROCERIES"
    TRANSIT = "TRANSIT"
    UTILITIES = "UTILITIES"
    TUITION_BOOKS = "TUITION_BOOKS"
    EMERGENCY_FUND = "EMERGENCY_FUND"
    OTHER = "OTHER"


class BudgetEntryCreate(BaseModel):
    month: YearMonth
    category: BudgetCategory
    entry_type: BudgetEntryType
    amount_cents: int = Field(gt=0, le=100_000_000)
    label: str | None = Field(None, max_length=120)


class BudgetEntryOut(APIModel):
    id: uuid.UUID
    month: str
    category: BudgetCategory
    entry_type: BudgetEntryType
    amount_cents: int
    label: str | None
    created_at: datetime


class CategoryTotal(BaseModel):
    category: BudgetCategory
    entry_type: BudgetEntryType
    total_cents: int


class BudgetSummary(BaseModel):
    month: str
    income_cents: int
    expense_cents: int
    net_cents: int
    savings_rate: float = Field(description="net / income, 0 when income is 0")
    categories: list[CategoryTotal]
    entries: list[BudgetEntryOut]
