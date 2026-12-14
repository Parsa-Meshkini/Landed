from datetime import timedelta

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import utcnow
from app.models import CampusCode, PartnerClick, PartnerOffer, Referral, Subscription, User
from app.models.enums import PartnerCategory, ReferralStatus, SubscriptionStatus
from tests.conftest import MakeUser


async def test_kpis_require_admin(client: AsyncClient, make_user: MakeUser) -> None:
    assert (await client.get("/api/v1/admin/kpis")).status_code == 401
    u = await make_user()
    r = await client.get("/api/v1/admin/kpis", headers=u.headers)
    assert r.status_code == 403 and r.json()["detail"]["code"] == "FORBIDDEN"


async def test_kpis_empty_database(client: AsyncClient, make_user: MakeUser) -> None:
    admin = await make_user(role="ADMIN")
    r = await client.get("/api/v1/admin/kpis", headers=admin.headers)
    assert r.status_code == 200, r.text
    data = r.json()
    kpis = {k["key"]: k for k in data["kpis"]}
    assert kpis["signups"]["value"] == 0  # admins are not sign-ups
    assert kpis["plus_conversion"]["value"] == 0 and kpis["day90_retention"]["value"] == 0
    assert kpis["active_partners"]["value"] == 0
    assert data["referrals"] == {"pending": 0, "qualified": 0, "rewarded": 0}
    assert data["campus_pass"] == [] and data["partner_clicks"] == []


async def _set_dates(db: AsyncSession, user: User, created_days_ago: int,
                     active_days_after_signup: int | None) -> None:
    row = await db.get(User, user.id)
    row.created_at = utcnow() - timedelta(days=created_days_ago)
    row.last_active_at = (None if active_days_after_signup is None
                          else row.created_at + timedelta(days=active_days_after_signup))
    await db.commit()


async def test_kpi_math(client: AsyncClient, make_user: MakeUser, db: AsyncSession) -> None:
    admin = await make_user(role="ADMIN")
    # 10 USERs.
    users = [await make_user() for _ in range(10)]

    # Day-90 cohort (>= 90 days old): u0..u4. Retained: u0, u1 (active >= day 90) → 2/5 = 40%.
    await _set_dates(db, users[0].user, 200, 120)
    await _set_dates(db, users[1].user, 100, 90)
    await _set_dates(db, users[2].user, 150, 89)
    await _set_dates(db, users[3].user, 95, 1)
    await _set_dates(db, users[4].user, 91, None)
    # u5..u9 are too young for the cohort even if active.
    await _set_dates(db, users[5].user, 30, 29)

    # Plus conversion: only u6 is a live, paid Stripe Plus user → 1/10 = 10%.
    async def set_sub(u, **fields) -> None:
        sub = await db.scalar(select(Subscription).where(Subscription.user_id == u.user.id))
        for k, v in fields.items():
            setattr(sub, k, v)
        await db.commit()

    future, past = utcnow() + timedelta(days=20), utcnow() - timedelta(days=1)
    await set_sub(users[6], tier="PLUS", stripe_sub_id="sub_live", status="ACTIVE",
                  current_period_end=future)
    # Not counted: referral-reward Plus (no Stripe id), expired paid, past-due paid, Campus Pass.
    await set_sub(users[7], tier="PLUS", status=SubscriptionStatus.TRIALING,
                  current_period_end=future)
    await set_sub(users[8], tier="PLUS", stripe_sub_id="sub_expired", status="ACTIVE",
                  current_period_end=past)
    await set_sub(users[9], tier="PLUS", stripe_sub_id="sub_pastdue", status="PAST_DUE",
                  current_period_end=future)
    await set_sub(users[5], tier="CAMPUS_PASS", status="TRIALING", current_period_end=future)
    # Admin with paid Plus is ignored entirely.
    await set_sub(admin, tier="PLUS", stripe_sub_id="sub_admin", status="ACTIVE",
                  current_period_end=future)

    # Partners: 2 schools active (York has 2 codes), 1 inactive, 1 expired + 2 active offers.
    db.add_all([
        CampusCode(code="YORKU-K7QM-P4XD", school_name="York University", used_count=7),
        CampusCode(code="YORKGRAD", school_name="York University", used_count=1),
        CampusCode(code="TMU-9RHT-B3WN", school_name="Toronto Metropolitan University",
                   used_count=3),
        CampusCode(code="OLD2020", school_name="Old College", active=False, used_count=9),
        CampusCode(code="EXP2025", school_name="Expired College",
                   expires_at=utcnow() - timedelta(days=1)),
    ])
    a = PartnerOffer(name="A Bank", category=PartnerCategory.BANK, tagline_key="a",
                     cta_url="https://example.com/a")
    b = PartnerOffer(name="B Mobile", category=PartnerCategory.TELECOM, tagline_key="b",
                     cta_url="https://example.com/b")
    c = PartnerOffer(name="C Homes", category=PartnerCategory.LANDLORD, tagline_key="c",
                     cta_url="https://example.com/c", active=False)
    db.add_all([a, b, c])
    await db.flush()
    db.add_all([PartnerClick(offer_id=b.id, user_id=users[0].user.id),
                PartnerClick(offer_id=b.id), PartnerClick(offer_id=c.id)])
    db.add_all([
        Referral(referrer_id=users[0].user.id, referee_id=users[1].user.id),
        Referral(referrer_id=users[0].user.id, referee_id=users[2].user.id,
                 status=ReferralStatus.QUALIFIED),
        Referral(referrer_id=users[0].user.id, referee_id=users[3].user.id,
                 status=ReferralStatus.REWARDED),
        Referral(referrer_id=users[1].user.id, referee_id=users[4].user.id,
                 status=ReferralStatus.REWARDED),
    ])
    await db.commit()

    r = await client.get("/api/v1/admin/kpis", headers=admin.headers)
    assert r.status_code == 200, r.text
    data = r.json()
    kpis = {k["key"]: k for k in data["kpis"]}

    assert kpis["signups"] == {"key": "signups", "label": "Total sign-ups", "value": 10,
                               "target": 5000, "unit": "count", "progress_percent": 0.2}
    assert kpis["plus_conversion"]["value"] == 10.0
    assert kpis["plus_conversion"]["unit"] == "percent"
    assert kpis["plus_conversion"]["progress_percent"] == 100.0
    assert kpis["day90_retention"]["value"] == 40.0
    assert kpis["day90_retention"]["target"] == 40
    assert kpis["day90_retention"]["progress_percent"] == 100.0
    assert kpis["active_partners"]["value"] == 4  # York + TMU + 2 active offers
    assert kpis["active_partners"]["progress_percent"] == 80.0

    # Active codes first (by used_count), then expired, then retired (issue #40).
    assert [c["code"] for c in data["campus_pass"]] == [
        "YORKU-K7QM-P4XD", "TMU-9RHT-B3WN", "YORKGRAD", "EXP2025", "OLD2020"]
    by_code = {c["code"]: c for c in data["campus_pass"]}
    assert by_code["YORKU-K7QM-P4XD"]["status"] == "active" and by_code["YORKU-K7QM-P4XD"]["active"] is True
    assert by_code["EXP2025"]["status"] == "expired" and by_code["EXP2025"]["active"] is True
    assert by_code["OLD2020"] == {
        "code": "OLD2020", "school_name": "Old College", "used_count": 9,
        "active": False, "expires_at": None, "status": "retired",
    }
    assert data["referrals"] == {"pending": 1, "qualified": 1, "rewarded": 2}
    clicks = [(p["name"], p["clicks"]) for p in data["partner_clicks"]]
    assert clicks == [("B Mobile", 2), ("C Homes", 1), ("A Bank", 0)]


async def test_progress_capped_and_rounded(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    admin = await make_user(role="ADMIN")
    users = [await make_user() for _ in range(3)]
    for u in users:
        await _set_dates(db, u.user, 100, 95)
    await _set_dates(db, users[0].user, 100, 10)  # 2/3 retained → 66.7%
    r = await client.get("/api/v1/admin/kpis", headers=admin.headers)
    kpis = {k["key"]: k for k in r.json()["kpis"]}
    assert kpis["day90_retention"]["value"] == 66.7
    assert kpis["day90_retention"]["progress_percent"] == 100.0
    assert kpis["signups"]["progress_percent"] == 0.1  # 3/5000 = 0.06%
