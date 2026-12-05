"""Checklist (K-2.1) endpoints. Contract stubs (501) until the task lands."""

import uuid

from fastapi import APIRouter, Depends, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.checklist import ChecklistItemOut, ChecklistItemUpdate, ChecklistResponse

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

router = APIRouter(prefix="/checklist", tags=["checklist"])


@router.get("", response_model=ChecklistResponse, responses=AUTHED)
async def get_checklist(_: Auth = Depends(bearer_scheme)) -> ChecklistResponse:
    raise _todo("K-2.1")


@router.patch("/{item_id}", response_model=ChecklistItemOut, responses={404: _ERR, **AUTHED})
async def update_checklist_item(
    item_id: uuid.UUID, body: ChecklistItemUpdate, _: Auth = Depends(bearer_scheme)
) -> ChecklistItemOut:
    raise _todo("K-2.1")
