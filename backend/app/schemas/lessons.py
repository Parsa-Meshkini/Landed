import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.common import APIModel


class LessonSummary(APIModel):
    id: uuid.UUID
    slug: str
    module: int
    sort_order: int
    read_minutes: int
    title_key: str
    summary_key: str
    completed: bool = False
    quiz_score: int | None = None


class LessonModule(BaseModel):
    module: int
    title_key: str
    lessons: list[LessonSummary]


class LessonListResponse(BaseModel):
    total: int
    completed: int
    modules: list[LessonModule]


class QuizOption(BaseModel):
    id: str
    label_key: str


class QuizQuestion(BaseModel):
    """A quiz question as sent to the client — the correct answer is never included."""

    id: str
    prompt_key: str
    options: list[QuizOption]


class LessonDetail(LessonSummary):
    content_key: str
    completed_at: datetime | None = None
    quiz: list[QuizQuestion]


class QuizSubmitRequest(BaseModel):
    answers: dict[str, str] = Field(
        description="question_id -> option_id", examples=[{"q1": "b", "q2": "a", "q3": "c"}]
    )


class QuizQuestionResult(BaseModel):
    question_id: str
    selected: str | None
    correct_option: str
    correct: bool
    explanation_key: str


class QuizResult(BaseModel):
    score: int
    total: int
    passed: bool
    best_score: int
    completed: bool
    results: list[QuizQuestionResult]
