import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.models.enums import Milestone
from app.schemas.common import APIModel


class ChecklistItemOut(APIModel):
    id: uuid.UUID
    slug: str
    milestone: Milestone
    sort_order: int
    title_key: str
    desc_key: str
    why_order_key: str | None
    est_minutes: int
    linked_lesson_slug: str | None
    completed: bool = False
    completed_at: datetime | None = None
    notes: str | None = None


class MilestoneGroup(BaseModel):
    milestone: Milestone
    total: int
    completed: int
    percent: int = Field(ge=0, le=100)
    items: list[ChecklistItemOut]


class ChecklistResponse(BaseModel):
    total: int
    completed: int
    overall_percent: int = Field(ge=0, le=100)
    milestones: list[MilestoneGroup]
    # First milestone that matches the user's arrival_stage (issue #61). Clients use this
    # for "Next up" and the default open section so pre-arrival work is not pushed first.
    focus_milestone: Milestone


class ChecklistItemUpdate(BaseModel):
    completed: bool
    notes: str | None = Field(None, max_length=2000)
