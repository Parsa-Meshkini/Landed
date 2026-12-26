"""Idempotent database seed: `python -m app.db.seed`.

Upserts First-90-Days checklist items, lessons + quizzes, Campus Pass codes, demo partner
offers and the demo admin user. Safe to run repeatedly: content rows are updated in place,
counters (e.g. campus code `used_count`) and user data are never reset.
Pass `--export-i18n` to also write contracts/i18n/content.en.json.
"""

import asyncio
import json
import sys
from pathlib import Path

from sqlalchemy import or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import hash_password
from app.db import seed_data as D
from app.models import (
    CampusCode,
    ChecklistItem,
    ConsentPreference,
    Lesson,
    PartnerOffer,
    Subscription,
    User,
)
from app.models.enums import Locale, Role
from app.services.codes import random_code

I18N_PATH = Path(__file__).resolve().parents[3] / "contracts" / "i18n" / "content.en.json"


async def _upsert(session: AsyncSession, model, key_field: str, key_value, **fields):
    obj = await session.scalar(select(model).where(getattr(model, key_field) == key_value))
    if obj is None:
        obj = model(**{key_field: key_value}, **fields)
        session.add(obj)
        return obj, True
    for name, value in fields.items():
        setattr(obj, name, value)
    return obj, False


async def seed_checklist(session: AsyncSession) -> int:
    order_in_milestone: dict = {}
    for slug, milestone, est, lesson, targets, *_text in D.CHECKLIST:
        order_in_milestone[milestone] = order_in_milestone.get(milestone, 0) + 1
        tk, dk, wk = D.checklist_keys(slug)
        has_why = _text[2] is not None
        await _upsert(
            session, ChecklistItem, "slug", slug,
            milestone=milestone,
            sort_order=D.MILESTONE_ORDER.index(milestone) * 100 + order_in_milestone[milestone],
            title_key=tk, desc_key=dk, why_order_key=wk if has_why else None,
            est_minutes=est, linked_lesson_slug=lesson, target_statuses=list(targets),
        )
    return len(D.CHECKLIST)


async def seed_lessons(session: AsyncSession) -> int:
    per_module: dict[int, int] = {}
    for lesson in D.LESSONS:
        per_module[lesson["module"]] = per_module.get(lesson["module"], 0) + 1
        await _upsert(
            session, Lesson, "slug", lesson["slug"],
            module=lesson["module"],
            sort_order=lesson["module"] * 100 + per_module[lesson["module"]],
            read_minutes=lesson["read_minutes"],
            quiz_json=D.build_quiz_json(lesson["slug"], lesson["quiz"]),
            **D.lesson_keys(lesson["slug"]),
        )
    return len(D.LESSONS)


async def seed_campus_codes(session: AsyncSession) -> int:
    for code, school, days, max_uses in D.CAMPUS_CODES:
        # used_count / active are runtime state: only set on insert.
        obj = await session.scalar(select(CampusCode).where(CampusCode.code == code))
        if obj is None:
            session.add(CampusCode(code=code, school_name=school, trial_days=days,
                                   max_uses=max_uses, used_count=0, active=True))
        else:
            obj.school_name, obj.trial_days, obj.max_uses = school, days, max_uses
    await session.execute(update(CampusCode)
                          .where(CampusCode.code.in_(D.RETIRED_CAMPUS_CODES))
                          .values(active=False))
    return len(D.CAMPUS_CODES)


async def seed_partners(session: AsyncSession) -> int:
    for slug, name, category, featured, _tagline, url in D.PARTNERS:
        await _upsert(
            session, PartnerOffer, "name", name,
            category=category, featured=featured, cta_url=url,
            tagline_key=D.partner_tagline_key(slug),
        )
    return len(D.PARTNERS)


async def _unique_referral_code(session: AsyncSession) -> str:
    while True:
        code = random_code()
        if await session.scalar(select(User.id).where(User.referral_code == code)) is None:
            return code


async def seed_admin(session: AsyncSession) -> bool:
    settings = get_settings()
    email = settings.seed_admin_email.lower()
    # Emails are changeable and signup doesn't verify them, so holding the seed address proves
    # nothing: never promote its owner, and never add a second admin with the seed password.
    if await session.scalar(
        select(User.id).where(or_(User.role == Role.ADMIN, User.email == email)).limit(1)
    ):
        return False
    user = User(
        email=email,
        name="Landed Admin",
        password_hash=hash_password(settings.seed_admin_password),
        role=Role.ADMIN,
        locale=Locale.EN,
        onboarding_done=True,
        referral_code=await _unique_referral_code(session),
    )
    session.add(user)
    await session.flush()
    session.add_all([Subscription(user_id=user.id), ConsentPreference(user_id=user.id)])
    return True


async def run_seed(session: AsyncSession) -> dict[str, int | bool]:
    result = {
        "checklist_items": await seed_checklist(session),
        "lessons": await seed_lessons(session),
        "campus_codes": await seed_campus_codes(session),
        "partner_offers": await seed_partners(session),
        "admin_created": await seed_admin(session),
    }
    await session.commit()
    return result


def export_i18n() -> Path:
    I18N_PATH.parent.mkdir(parents=True, exist_ok=True)
    I18N_PATH.write_text(
        json.dumps(D.english_catalog(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    return I18N_PATH


async def _main(argv: list[str]) -> None:
    if "--export-i18n" in argv:
        print(f"Wrote {export_i18n()}")
        if "--only-i18n" in argv:
            return
    from app.db.session import SessionLocal, engine

    async with SessionLocal() as session:
        print("Seed complete:", await run_seed(session))
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(_main(sys.argv[1:]))
