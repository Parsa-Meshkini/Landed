from datetime import timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.core.config import get_settings
from app.db.base import utcnow
from app.models import CampusCode, Referral, Subscription
from tests.conftest import MakeUser


async def test_get_profile_matches_me(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    me = (await client.get("/api/v1/auth/me", headers=u.headers)).json()
    prof = (await client.get("/api/v1/profile", headers=u.headers)).json()
    assert me == prof
    assert prof["city"] == "Toronto" and prof["onboarding_done"] is False


async def test_profile_requires_auth(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/profile")).status_code == 401
    assert (await client.patch("/api/v1/profile", json={})).status_code == 401


async def test_onboarding_wizard_persists(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    body = {"locale": "fa", "newcomer_status": "international_student",
            "arrival_stage": "week_1", "city": " Toronto ", "onboarding_done": True}
    r = await client.patch("/api/v1/profile", json=body, headers=u.headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["locale"] == "fa" and data["newcomer_status"] == "international_student"
    assert data["arrival_stage"] == "week_1" and data["city"] == "Toronto"
    assert data["onboarding_done"] is True
    again = (await client.get("/api/v1/profile", headers=u.headers)).json()
    assert again["locale"] == "fa"


async def test_invalid_enum_is_422(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    r = await client.patch("/api/v1/profile", json={"locale": "de"}, headers=u.headers)
    assert r.status_code == 422


async def test_campus_pass_via_onboarding(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    u = await make_user()
    r = await client.patch("/api/v1/profile", json={"campus_code": " YORKU-K7QM-P4XD "},
                           headers=u.headers)
    assert r.status_code == 200, r.text
    plan = r.json()["plan"]
    assert r.json()["tier"] == "CAMPUS_PASS" and plan["is_plus"]
    code = await db.scalar(select(CampusCode).where(CampusCode.code == "YORKU-K7QM-P4XD"))
    assert code.used_count == 1
    # Second redemption by the same user is refused.
    r2 = await client.patch("/api/v1/profile", json={"campus_code": "TMU-9RHT-B3WN"},
                            headers=u.headers)
    assert r2.status_code == 409 and r2.json()["detail"]["code"] == "CAMPUS_PASS_ALREADY_USED"


async def test_profile_campus_code_shares_the_network_ceiling(
    client: AsyncClient, make_user: MakeUser, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_campus_pass_per_hour", 100)
    monkeypatch.setattr(get_settings(), "rate_limit_campus_pass_ip_per_hour", 2)
    people = [await make_user() for _ in range(3)]
    statuses = []
    for person in people:
        statuses.append((await client.patch(
            "/api/v1/profile", json={"campus_code": "NOPE2026"}, headers=person.headers
        )).status_code)
    assert statuses == [404, 404, 429]
    # Saving the rest of onboarding is not a code guess.
    saved = await client.patch(
        "/api/v1/profile", json={"city": "Waterloo"}, headers=people[2].headers
    )
    assert saved.status_code == 200
    assert saved.json()["city"] == "Waterloo"


async def test_campus_code_max_uses_enforced(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    code = await db.scalar(select(CampusCode).where(CampusCode.code == "SENECA-5JZC-V8EK"))
    code.max_uses, code.used_count = 1, 1
    await db.commit()
    u = await make_user()
    r = await client.patch("/api/v1/profile", json={"campus_code": "SENECA-5JZC-V8EK"},
                           headers=u.headers)
    assert r.status_code == 409 and r.json()["detail"]["code"] == "CAMPUS_CODE_UNAVAILABLE"


async def test_expired_campus_pass_reads_as_free(
    client: AsyncClient, make_user: MakeUser, db
) -> None:
    u = await make_user(tier="CAMPUS_PASS")
    sub = await db.scalar(select(Subscription).where(Subscription.user_id == u.user.id))
    sub.current_period_end = utcnow() - timedelta(days=1)
    await db.commit()
    me = (await client.get("/api/v1/auth/me", headers=u.headers)).json()
    assert me["tier"] == "FREE" and me["plan"]["is_plus"] is False  # D4


async def test_referral_then_campus_pass_does_not_reward(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    """#58: Campus Pass must not qualify referrals (farmable with shared school codes)."""
    referrer = await make_user()
    referee = await make_user()
    r = await client.patch("/api/v1/profile",
                           json={"referral_code": referrer.user.referral_code},
                           headers=referee.headers)
    assert r.status_code == 200, r.text
    ref = await db.scalar(select(Referral).where(Referral.referee_id == referee.user.id))
    assert ref.status == "PENDING"

    redeem = await client.patch("/api/v1/profile", json={"campus_code": "YORKU-K7QM-P4XD"},
                                headers=referee.headers)
    assert redeem.status_code == 200, redeem.text
    await db.refresh(ref)
    assert ref.status == "PENDING"
    referrer_me = (await client.get("/api/v1/auth/me", headers=referrer.headers)).json()
    assert referrer_me["tier"] == "FREE" and referrer_me["plan"]["is_plus"] is False
    referee_me = (await client.get("/api/v1/auth/me", headers=referee.headers)).json()
    assert referee_me["tier"] == "CAMPUS_PASS" and referee_me["plan"]["is_plus"] is True


async def test_referral_errors(client: AsyncClient, make_user: MakeUser) -> None:
    a, b = await make_user(), await make_user()
    me = await client.patch("/api/v1/profile", json={"referral_code": a.user.referral_code},
                            headers=a.headers)
    assert me.status_code == 400 and me.json()["detail"]["code"] == "REFERRAL_SELF"
    ok = await client.patch("/api/v1/profile", json={"referral_code": a.user.referral_code},
                            headers=b.headers)
    assert ok.status_code == 200
    again = await client.patch("/api/v1/profile", json={"referral_code": a.user.referral_code},
                               headers=b.headers)
    assert again.status_code == 409 and again.json()["detail"]["code"] == "ALREADY_REFERRED"
