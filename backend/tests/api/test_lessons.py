from httpx import AsyncClient
from sqlalchemy import select

from app.db import seed_data as D
from app.models import User
from app.models.content import UserLessonProgress
from app.services.lessons_service import pass_mark
from tests.conftest import MakeUser

SLUG = "credit-scores-101"  # answers: q1=b, q2=a, q3=c
URL = f"/api/v1/lessons/{SLUG}"
ALL_RIGHT = {"q1": "b", "q2": "a", "q3": "c"}
TWO_RIGHT = {"q1": "b", "q2": "a", "q3": "a"}
ONE_RIGHT = {"q1": "b", "q2": "b", "q3": "a"}


def _keys(obj) -> set[str]:
    if isinstance(obj, dict):
        return set(obj) | {k for v in obj.values() for k in _keys(v)}
    if isinstance(obj, list):
        return {k for v in obj for k in _keys(v)}
    return set()


async def test_lessons_require_auth(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/lessons")).status_code == 401
    assert (await client.get(URL)).status_code == 401
    assert (await client.post(f"{URL}/quiz", json={"answers": {}})).status_code == 401


async def test_list_lessons(client: AsyncClient, make_user: MakeUser, seeded) -> None:
    u = await make_user()
    r = await client.get("/api/v1/lessons", headers=u.headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert [m["module"] for m in data["modules"]] == [1, 2, 3, 4]
    assert [m["title_key"] for m in data["modules"]] == [
        f"lessons.module.{n}.title" for n in (1, 2, 3, 4)]
    assert data["total"] == len(D.LESSONS) and data["completed"] == 0
    for m in data["modules"]:
        orders = [lesson["sort_order"] for lesson in m["lessons"]]
        assert orders == sorted(orders) and orders
        assert all(lesson["module"] == m["module"] for lesson in m["lessons"])
        assert all(not lsn["completed"] and lsn["quiz_score"] is None for lsn in m["lessons"])
    assert data["modules"][0]["lessons"][0]["slug"] == SLUG


async def test_lesson_detail_hides_answers(
    client: AsyncClient, make_user: MakeUser, seeded
) -> None:
    u = await make_user()
    r = await client.get(URL, headers=u.headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["slug"] == SLUG and data["content_key"] == f"lesson.{SLUG}.content"
    assert len(data["quiz"]) == 3 and data["completed_at"] is None
    assert data["quiz"][0]["options"][0] == {"id": "a",
                                             "label_key": f"lesson.{SLUG}.quiz.q1.opt.a"}
    keys = _keys(data)
    assert "answer" not in keys and "explanation_key" not in keys
    assert "correct_option" not in keys


async def test_unknown_slug_404(client: AsyncClient, make_user: MakeUser, seeded) -> None:
    u = await make_user()
    for r in (await client.get("/api/v1/lessons/nope", headers=u.headers),
              await client.post("/api/v1/lessons/nope/quiz", json={"answers": {}},
                                headers=u.headers)):
        assert r.status_code == 404 and r.json()["detail"]["code"] == "LESSON_NOT_FOUND"


async def test_quiz_grading_and_pass(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    u = await make_user()
    r = await client.post(f"{URL}/quiz", json={"answers": TWO_RIGHT}, headers=u.headers)
    assert r.status_code == 200, r.text
    res = r.json()
    assert res["score"] == 2 and res["total"] == 3 and res["passed"] is True
    assert res["best_score"] == 2 and res["completed"] is True
    by_q = {x["question_id"]: x for x in res["results"]}
    assert by_q["q3"] == {"question_id": "q3", "selected": "a", "correct_option": "c",
                          "correct": False,
                          "explanation_key": f"lesson.{SLUG}.quiz.q3.explanation"}
    assert by_q["q1"]["correct"] is True

    detail = (await client.get(URL, headers=u.headers)).json()
    assert detail["completed"] is True and detail["quiz_score"] == 2
    assert detail["completed_at"] is not None
    listing = (await client.get("/api/v1/lessons", headers=u.headers)).json()
    assert listing["completed"] == 1
    assert (await db.get(User, u.user.id)).last_active_at is not None


async def test_fail_does_not_complete_and_missing_is_wrong(
    client: AsyncClient, make_user: MakeUser, seeded
) -> None:
    u = await make_user()
    res = (await client.post(f"{URL}/quiz", json={"answers": {"q1": "b"}},
                             headers=u.headers)).json()
    assert res["score"] == 1 and res["passed"] is False and res["completed"] is False
    missing = [x for x in res["results"] if x["question_id"] != "q1"]
    assert all(x["selected"] is None and x["correct"] is False for x in missing)
    detail = (await client.get(URL, headers=u.headers)).json()
    assert detail["completed"] is False and detail["quiz_score"] == 1


async def test_best_score_kept_and_completion_sticky(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    u = await make_user()
    await client.post(f"{URL}/quiz", json={"answers": ALL_RIGHT}, headers=u.headers)
    first = await db.scalar(select(UserLessonProgress).where(
        UserLessonProgress.user_id == u.user.id))
    first_at = first.completed_at
    assert first.quiz_score == 3 and first.completed and first_at is not None

    res = (await client.post(f"{URL}/quiz", json={"answers": ONE_RIGHT},
                             headers=u.headers)).json()
    assert res["score"] == 1 and res["passed"] is False
    assert res["best_score"] == 3 and res["completed"] is True

    await client.post(f"{URL}/quiz", json={"answers": TWO_RIGHT}, headers=u.headers)
    await db.refresh(first)
    assert first.quiz_score == 3 and first.completed and first.completed_at == first_at
    rows = (await db.scalars(select(UserLessonProgress).where(
        UserLessonProgress.user_id == u.user.id))).all()
    assert len(rows) == 1


async def test_unknown_question_422(client: AsyncClient, make_user: MakeUser, seeded) -> None:
    u = await make_user()
    r = await client.post(f"{URL}/quiz", json={"answers": {**ALL_RIGHT, "q9": "a"}},
                          headers=u.headers)
    assert r.status_code == 422 and r.json()["detail"]["code"] == "INVALID_QUIZ_ANSWERS"
    detail = (await client.get(URL, headers=u.headers)).json()
    assert detail["quiz_score"] is None


async def test_user_isolation(client: AsyncClient, make_user: MakeUser, seeded) -> None:
    a, b = await make_user(), await make_user()
    await client.post(f"{URL}/quiz", json={"answers": ALL_RIGHT}, headers=a.headers)
    detail_b = (await client.get(URL, headers=b.headers)).json()
    assert detail_b["completed"] is False and detail_b["quiz_score"] is None
    listing_b = (await client.get("/api/v1/lessons", headers=b.headers)).json()
    assert listing_b["completed"] == 0


def test_pass_mark() -> None:
    assert pass_mark(3) == 2
    assert pass_mark(4) == 3
    assert pass_mark(6) == 4
