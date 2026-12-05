"""Admin (K-5.2) endpoints. Contract stubs (501) until the task lands."""


from fastapi import APIRouter, Depends, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.admin import AdminKpis

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/kpis", response_model=AdminKpis, responses={403: _ERR, **AUTHED})
async def admin_kpis(_: Auth = Depends(bearer_scheme)) -> AdminKpis:
    raise _todo("K-5.2")
