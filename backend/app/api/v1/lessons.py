"""Lessons & quizzes (K-2.2)."""

from fastapi import APIRouter

from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED
from app.api.responses import ERR as _ERR
from app.schemas.lessons import LessonDetail, LessonListResponse, QuizResult, QuizSubmitRequest
from app.services import lessons_service

router = APIRouter(prefix="/lessons", tags=["lessons"])


@router.get("", response_model=LessonListResponse, responses=AUTHED)
async def list_lessons(user: CurrentUser, db: DB) -> LessonListResponse:
    """Modules 1–4 with their lessons and the user's completion / best quiz score."""
    return await lessons_service.list_lessons(db, user)


@router.get("/{slug}", response_model=LessonDetail, responses={404: _ERR, **AUTHED})
async def get_lesson(slug: str, user: CurrentUser, db: DB) -> LessonDetail:
    """Lesson content + quiz questions (never the answers). Errors: `LESSON_NOT_FOUND` (404)."""
    return await lessons_service.get_lesson(db, user, slug)


@router.post("/{slug}/quiz", response_model=QuizResult,
             responses={404: _ERR, 422: _ERR, **AUTHED})
async def submit_quiz(
    slug: str, body: QuizSubmitRequest, user: CurrentUser, db: DB
) -> QuizResult:
    """Grade server-side; pass = at least 2 of 3. Keeps the best score. Errors:
    `LESSON_NOT_FOUND` (404), `INVALID_QUIZ_ANSWERS` (422, unknown question id)."""
    return await lessons_service.submit_quiz(db, user, slug, body)
