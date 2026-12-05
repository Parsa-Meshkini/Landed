"""Lessons & quizzes (K-2.2). Quizzes are graded server-side; answers never leave the API."""

import math

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.base import utcnow
from app.models import User
from app.models.content import Lesson, UserLessonProgress
from app.schemas.lessons import (
    LessonDetail,
    LessonListResponse,
    LessonModule,
    LessonSummary,
    QuizOption,
    QuizQuestion,
    QuizQuestionResult,
    QuizResult,
    QuizSubmitRequest,
)

MODULES = (1, 2, 3, 4)


def module_title_key(module: int) -> str:
    return f"lessons.module.{module}.title"


def pass_mark(total: int) -> int:
    """Questions needed to pass: ceil(2/3 of total) — 2 of 3."""
    return math.ceil(total * 2 / 3)


def _not_found() -> AppError:
    return AppError(status.HTTP_404_NOT_FOUND, "LESSON_NOT_FOUND", "Lesson not found")


async def _get_lesson(db: AsyncSession, slug: str) -> Lesson:
    lesson = await db.scalar(select(Lesson).where(Lesson.slug == slug))
    if lesson is None:
        raise _not_found()
    return lesson


async def _progress(db: AsyncSession, user: User, lesson: Lesson) -> UserLessonProgress | None:
    return await db.scalar(select(UserLessonProgress).where(
        UserLessonProgress.user_id == user.id, UserLessonProgress.lesson_id == lesson.id
    ))


def _summary(lesson: Lesson, progress: UserLessonProgress | None) -> LessonSummary:
    out = LessonSummary.model_validate(lesson)
    if progress is not None:
        out.completed = progress.completed
        out.quiz_score = progress.quiz_score
    return out


async def list_lessons(db: AsyncSession, user: User) -> LessonListResponse:
    lessons = (await db.scalars(
        select(Lesson).order_by(Lesson.module, Lesson.sort_order, Lesson.slug)
    )).all()
    rows = (await db.scalars(
        select(UserLessonProgress).where(UserLessonProgress.user_id == user.id)
    )).all()
    progress = {p.lesson_id: p for p in rows}

    modules = sorted(set(MODULES) | {lesson.module for lesson in lessons})
    grouped: dict[int, list[LessonSummary]] = {m: [] for m in modules}
    for lesson in lessons:
        grouped[lesson.module].append(_summary(lesson, progress.get(lesson.id)))
    summaries = [s for m in modules for s in grouped[m]]
    return LessonListResponse(
        total=len(summaries),
        completed=sum(1 for s in summaries if s.completed),
        modules=[LessonModule(module=m, title_key=module_title_key(m), lessons=grouped[m])
                 for m in modules],
    )


def public_quiz(quiz_json: list[dict]) -> list[QuizQuestion]:
    """Strip `answer` / `explanation_key` — only id, prompt and options go to the client."""
    return [
        QuizQuestion(
            id=q["id"], prompt_key=q["prompt_key"],
            options=[QuizOption(id=o["id"], label_key=o["label_key"]) for o in q["options"]],
        )
        for q in quiz_json or []
    ]


async def get_lesson(db: AsyncSession, user: User, slug: str) -> LessonDetail:
    lesson = await _get_lesson(db, slug)
    progress = await _progress(db, user, lesson)
    summary = _summary(lesson, progress)
    return LessonDetail(
        **summary.model_dump(),
        content_key=lesson.content_key,
        completed_at=progress.completed_at if progress else None,
        quiz=public_quiz(lesson.quiz_json),
    )


async def submit_quiz(
    db: AsyncSession, user: User, slug: str, body: QuizSubmitRequest
) -> QuizResult:
    lesson = await _get_lesson(db, slug)
    questions = lesson.quiz_json or []
    known = {q["id"] for q in questions}
    unknown = sorted(set(body.answers) - known)
    if unknown:
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "INVALID_QUIZ_ANSWERS",
                       f"Unknown question id(s): {', '.join(unknown)}")

    results: list[QuizQuestionResult] = []
    for q in questions:
        selected = body.answers.get(q["id"])
        results.append(QuizQuestionResult(
            question_id=q["id"], selected=selected, correct_option=q["answer"],
            correct=selected == q["answer"], explanation_key=q["explanation_key"],
        ))
    score = sum(1 for r in results if r.correct)
    total = len(results)
    passed = total > 0 and score >= pass_mark(total)

    now = utcnow()
    progress = await _progress(db, user, lesson)
    if progress is None:
        progress = UserLessonProgress(user_id=user.id, lesson_id=lesson.id, completed=False)
        db.add(progress)
    if progress.quiz_score is None or score > progress.quiz_score:
        progress.quiz_score = score
    if passed and not progress.completed:
        progress.completed = True
        progress.completed_at = progress.completed_at or now
    user.last_active_at = now
    await db.commit()

    return QuizResult(
        score=score, total=total, passed=passed, best_score=progress.quiz_score,
        completed=progress.completed, results=results,
    )
