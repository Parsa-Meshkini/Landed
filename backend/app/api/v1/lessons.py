"""Lessons (K-2.2) endpoints. Contract stubs (501) until the task lands."""


from fastapi import APIRouter, Depends, status
from fastapi.security import HTTPAuthorizationCredentials

from app.api.deps import bearer_scheme
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.core.errors import AppError
from app.schemas.lessons import LessonDetail, LessonListResponse, QuizResult, QuizSubmitRequest

Auth = HTTPAuthorizationCredentials | None


def _todo(task: str) -> AppError:
    return AppError(
        status.HTTP_501_NOT_IMPLEMENTED, "NOT_IMPLEMENTED", f"Planned endpoint — ships in {task}"
    )

router = APIRouter(prefix="/lessons", tags=["lessons"])


@router.get("", response_model=LessonListResponse, responses=AUTHED)
async def list_lessons(_: Auth = Depends(bearer_scheme)) -> LessonListResponse:
    raise _todo("K-2.2")


@router.get("/{slug}", response_model=LessonDetail, responses={404: _ERR, **AUTHED})
async def get_lesson(slug: str, _: Auth = Depends(bearer_scheme)) -> LessonDetail:
    raise _todo("K-2.2")


@router.post("/{slug}/quiz", response_model=QuizResult, responses={404: _ERR, **AUTHED})
async def submit_quiz(
    slug: str, body: QuizSubmitRequest, _: Auth = Depends(bearer_scheme)
) -> QuizResult:
    raise _todo("K-2.2")
