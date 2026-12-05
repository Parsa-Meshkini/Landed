"""Privacy (K-5.3) endpoints. Contract stubs (501) until the task lands."""


from fastapi import APIRouter, Depends, Response, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED
from app.core.errors import AppError
from app.schemas.privacy import ConsentOut, ConsentUpdate, PrivacyExport

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

router = APIRouter(prefix="/privacy", tags=["privacy"])


@router.get("/consents", response_model=ConsentOut, responses=AUTHED)
async def get_consents(_: Auth = Depends(bearer_scheme)) -> ConsentOut:
    raise _todo("K-5.3")


@router.patch("/consents", response_model=ConsentOut, responses=AUTHED)
async def update_consents(body: ConsentUpdate, _: Auth = Depends(bearer_scheme)) -> ConsentOut:
    raise _todo("K-5.3")


@router.get("/export", response_model=PrivacyExport, responses=AUTHED)
async def export_data(_: Auth = Depends(bearer_scheme)) -> PrivacyExport:
    raise _todo("K-5.3")


@router.delete("/account", status_code=204, responses=AUTHED,
                description="Deletes/anonymizes all PII and clears the refresh cookie.")
async def delete_account(response: Response, _: Auth = Depends(bearer_scheme)) -> None:
    raise _todo("K-5.3")
