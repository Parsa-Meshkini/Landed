import uuid

from sqlalchemy import ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedAtMixin, UUIDPkMixin
from app.models._types import str_enum
from app.models.enums import BudgetEntryType


class BudgetEntry(UUIDPkMixin, CreatedAtMixin, Base):
    __tablename__ = "budget_entries"
    __table_args__ = (Index("ix_budget_entries_user_month", "user_id", "month"),)

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    month: Mapped[str] = mapped_column(String(7))  # YYYY-MM
    category: Mapped[str] = mapped_column(String(40))
    entry_type: Mapped[BudgetEntryType] = mapped_column(str_enum(BudgetEntryType))
    amount_cents: Mapped[int] = mapped_column(Integer)
    label: Mapped[str | None] = mapped_column(String(120))
