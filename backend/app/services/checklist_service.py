"""First 90 Days checklist (K-2.1): personalized items merged with per-user progress."""

import uuid

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.base import utcnow
from app.models import User
from app.models.content import ChecklistItem, UserChecklistProgress
from app.models.enums import ArrivalStage, Milestone
from app.schemas.checklist import (
    ChecklistItemOut,
    ChecklistItemUpdate,
    ChecklistResponse,
    MilestoneGroup,
)

# Onboarding arrival_stage → first checklist milestone that still matters (issue #61).
_ARRIVAL_FOCUS: dict[ArrivalStage, Milestone] = {
    ArrivalStage.BEFORE_ARRIVAL: Milestone.PRE_ARRIVAL,
    ArrivalStage.WEEK_1: Milestone.WEEK_1,
    ArrivalStage.MONTH_1_3: Milestone.TERM_START,
    ArrivalStage.MONTH_3_12: Milestone.APARTMENT_HUNT,
    ArrivalStage.YEAR_1_PLUS: Milestone.FIRST_TAX,
}


def percent(done: int, total: int) -> int:
    """Integer percentage rounded half-up, clamped to 0..100 (0 when there is nothing to do)."""
    if total <= 0:
        return 0
    return max(0, min(100, (done * 200 + total) // (2 * total)))


def focus_milestone_for(user: User) -> Milestone:
    """Milestone the checklist and dashboard should open on for this arrival stage."""
    if user.arrival_stage is None:
        return Milestone.PRE_ARRIVAL
    return _ARRIVAL_FOCUS.get(user.arrival_stage, Milestone.PRE_ARRIVAL)


def is_visible(item: ChecklistItem, user: User) -> bool:
    """Empty `target_statuses` = everyone; otherwise the user's status must be listed."""
    targets = item.target_statuses or []
    if not targets:
        return True
    return user.newcomer_status is not None and user.newcomer_status.value in targets


def _item_out(item: ChecklistItem, progress: UserChecklistProgress | None) -> ChecklistItemOut:
    out = ChecklistItemOut.model_validate(item)
    if progress is not None:
        out.completed = progress.completed
        out.completed_at = progress.completed_at
        out.notes = progress.notes
    return out


async def get_checklist(db: AsyncSession, user: User) -> ChecklistResponse:
    items = (await db.scalars(
        select(ChecklistItem).order_by(ChecklistItem.sort_order, ChecklistItem.slug)
    )).all()
    rows = (await db.scalars(
        select(UserChecklistProgress).where(UserChecklistProgress.user_id == user.id)
    )).all()
    progress = {p.item_id: p for p in rows}

    by_milestone: dict[Milestone, list[ChecklistItemOut]] = {m: [] for m in Milestone}
    for item in items:
        if is_visible(item, user):
            by_milestone[item.milestone].append(_item_out(item, progress.get(item.id)))

    groups: list[MilestoneGroup] = []
    total = done = 0
    for milestone in Milestone:
        group_items = by_milestone[milestone]
        g_done = sum(1 for i in group_items if i.completed)
        groups.append(MilestoneGroup(
            milestone=milestone, total=len(group_items), completed=g_done,
            percent=percent(g_done, len(group_items)), items=group_items,
        ))
        total += len(group_items)
        done += g_done
    return ChecklistResponse(
        total=total,
        completed=done,
        overall_percent=percent(done, total),
        milestones=groups,
        focus_milestone=focus_milestone_for(user),
    )


async def update_item(
    db: AsyncSession, user: User, item_id: uuid.UUID, body: ChecklistItemUpdate
) -> ChecklistItemOut:
    item = await db.get(ChecklistItem, item_id)
    if item is None or not is_visible(item, user):
        raise AppError(status.HTTP_404_NOT_FOUND, "CHECKLIST_ITEM_NOT_FOUND",
                       "Checklist item not found")
    progress = await db.scalar(select(UserChecklistProgress).where(
        UserChecklistProgress.user_id == user.id, UserChecklistProgress.item_id == item.id
    ))
    if progress is None:
        progress = UserChecklistProgress(user_id=user.id, item_id=item.id, completed=False)
        db.add(progress)

    now = utcnow()
    if body.completed:
        if not progress.completed or progress.completed_at is None:
            progress.completed_at = now
    else:
        progress.completed_at = None
    progress.completed = body.completed
    if "notes" in body.model_fields_set:
        progress.notes = body.notes
    user.last_active_at = now
    await db.commit()
    await db.refresh(progress)
    return _item_out(item, progress)
