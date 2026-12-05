"""First 90 Days checklist (K-2.1)."""

import uuid

from fastapi import APIRouter

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.schemas.checklist import ChecklistItemOut, ChecklistItemUpdate, ChecklistResponse
from app.services import checklist_service

router = APIRouter(prefix="/checklist", tags=["checklist"])


@router.get("", response_model=ChecklistResponse, responses=AUTHED)
async def get_checklist(user: CurrentUser, db: DB) -> ChecklistResponse:
    """The 5 milestone groups personalized by `newcomer_status`, with the user's progress."""
    return await checklist_service.get_checklist(db, user)


@router.patch("/{item_id}", response_model=ChecklistItemOut, responses={404: _ERR, **AUTHED})
async def update_checklist_item(
    item_id: uuid.UUID, body: ChecklistItemUpdate, user: CurrentUser, db: DB
) -> ChecklistItemOut:
    """Toggle completion (and optionally set notes). Errors: `CHECKLIST_ITEM_NOT_FOUND` (404)."""
    return await checklist_service.update_item(db, user, item_id, body)
