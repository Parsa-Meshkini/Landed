from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import verify_password
from app.db import seed_data as D
from app.db.seed import run_seed, seed_admin
from app.models import CampusCode, ChecklistItem, Lesson, PartnerOffer, Subscription, User
from app.models.enums import Milestone, Role


async def _count(db: AsyncSession, model) -> int:
    return await db.scalar(select(func.count()).select_from(model))


async def test_seed_populates_and_is_idempotent(db: AsyncSession) -> None:
    first = await run_seed(db)
    assert first["admin_created"] is True

    code = await db.scalar(select(CampusCode).where(CampusCode.code == "YORKU-K7QM-P4XD"))
    code.used_count = 7  # runtime state must survive a re-seed
    await db.commit()

    second = await run_seed(db)
    assert second["admin_created"] is False

    assert await _count(db, ChecklistItem) == len(D.CHECKLIST)
    assert await _count(db, Lesson) == len(D.LESSONS)
    assert await _count(db, CampusCode) == 3
    assert await _count(db, PartnerOffer) == len(D.PARTNERS)
    assert await _count(db, User) == 1
    assert await _count(db, Subscription) == 1
    await db.refresh(code)
    assert code.used_count == 7


async def test_seed_retires_guessable_legacy_codes(db: AsyncSession) -> None:
    db.add(CampusCode(code="YORK2026", school_name="York University", used_count=4, active=True))
    await db.commit()
    await run_seed(db)
    legacy = await db.scalar(select(CampusCode).where(CampusCode.code == "YORK2026"))
    await db.refresh(legacy)
    assert legacy.active is False and legacy.used_count == 4
    for code, *_ in D.CAMPUS_CODES:
        assert len(code) >= 12 and "-" in code


async def test_seed_admin(db: AsyncSession) -> None:
    await run_seed(db)
    admin = await db.scalar(select(User))
    assert admin.role == Role.ADMIN
    assert verify_password("change-me-admin", admin.password_hash)
    assert len(admin.referral_code) == 8


async def test_checklist_covers_all_five_milestones(db: AsyncSession) -> None:
    await run_seed(db)
    milestones = set(await db.scalars(select(ChecklistItem.milestone)))
    assert milestones == set(Milestone)
    for slug in ("apply-for-sin", "open-chequing-account"):  # E2E journey #2
        assert await db.scalar(select(ChecklistItem).where(ChecklistItem.slug == slug))


def test_lessons_four_modules_with_three_question_quizzes() -> None:
    assert {lesson["module"] for lesson in D.LESSONS} == {1, 2, 3, 4}
    for lesson in D.LESSONS:
        quiz = D.build_quiz_json(lesson["slug"], lesson["quiz"])
        assert len(quiz) == 3
        for q in quiz:
            assert q["answer"] in {o["id"] for o in q["options"]}


def test_linked_lessons_exist() -> None:
    slugs = {lesson["slug"] for lesson in D.LESSONS}
    for item in D.CHECKLIST:
        assert item[3] is None or item[3] in slugs, item[0]


def test_every_referenced_key_has_english_text() -> None:
    cat = D.english_catalog()
    for slug, *_rest, why in D.CHECKLIST:
        tk, dk, wk = D.checklist_keys(slug)
        assert tk in cat and dk in cat and (why is None or wk in cat)
    for lesson in D.LESSONS:
        for key in D.lesson_keys(lesson["slug"]).values():
            assert key in cat
        for q in D.build_quiz_json(lesson["slug"], lesson["quiz"]):
            assert q["prompt_key"] in cat and q["explanation_key"] in cat
            assert all(o["label_key"] in cat for o in q["options"])


def test_transit_housing_copy_is_region_neutral() -> None:
    """#41: Waterloo (etc.) users must not see GTA-only checklist / module titles."""
    cat = D.english_catalog()
    title = cat["checklist.research-transit-housing.title"]
    desc = cat["checklist.research-transit-housing.desc"]
    module = cat["lessons.module.4.title"]
    assert "GTA" not in title and "GTA" not in module
    assert "local" in title.lower()
    assert "Toronto" in desc and "Waterloo" in desc
    assert module == "Renting in Canada (Ontario)"


async def test_reseed_after_the_admin_changed_email_creates_no_second_admin(
    db: AsyncSession,
) -> None:
    await seed_admin(db)
    admin = await db.scalar(select(User))
    admin.email = "moved@example.com"
    await db.commit()
    assert await seed_admin(db) is False
    assert (await db.scalars(select(User.email))).all() == ["moved@example.com"]

    # Someone else then takes the vacated seed address: the next deploy must not promote them.
    db.add(User(email="admin@example.com", name="X", password_hash="x", role=Role.USER,
                referral_code="SQUATTER"))
    await db.commit()
    await seed_admin(db)
    squatter = await db.scalar(select(User).where(User.email == "admin@example.com"))
    assert squatter.role == Role.USER
