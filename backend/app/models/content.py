import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, JSONType, UUIDPkMixin
from app.models._types import str_enum
from app.models.enums import Milestone


class ChecklistItem(UUIDPkMixin, Base):
    __tablename__ = "checklist_items"

    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    milestone: Mapped[Milestone] = mapped_column(str_enum(Milestone), index=True)
    sort_order: Mapped[int] = mapped_column(Integer)
    title_key: Mapped[str] = mapped_column(String(160))
    desc_key: Mapped[str] = mapped_column(String(160))
    why_order_key: Mapped[str | None] = mapped_column(String(160))
    est_minutes: Mapped[int] = mapped_column(Integer, default=15)
    linked_lesson_slug: Mapped[str | None] = mapped_column(String(80))
    # Newcomer statuses this item applies to; empty list = everyone.
    target_statuses: Mapped[list[str]] = mapped_column(JSONType, default=list)


class UserChecklistProgress(UUIDPkMixin, Base):
    __tablename__ = "user_checklist_progress"
    __table_args__ = (UniqueConstraint("user_id", "item_id", name="uq_user_checklist_item"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    item_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("checklist_items.id", ondelete="CASCADE")
    )
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)


class Lesson(UUIDPkMixin, Base):
    __tablename__ = "lessons"

    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    module: Mapped[int] = mapped_column(Integer, index=True)
    sort_order: Mapped[int] = mapped_column(Integer)
    read_minutes: Mapped[int] = mapped_column(Integer, default=3)
    title_key: Mapped[str] = mapped_column(String(160))
    summary_key: Mapped[str] = mapped_column(String(160))
    content_key: Mapped[str] = mapped_column(String(160))
    # [{"id": "q1", "prompt_key": ..., "options": [{"id": "a", "label_key": ...}],
    #   "answer": "a", "explanation_key": ...}]
    quiz_json: Mapped[list[dict]] = mapped_column(JSONType, default=list)


class UserLessonProgress(UUIDPkMixin, Base):
    __tablename__ = "user_lesson_progress"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    lesson_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"))
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    quiz_score: Mapped[int | None] = mapped_column(Integer)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
