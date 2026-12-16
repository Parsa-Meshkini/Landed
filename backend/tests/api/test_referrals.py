from datetime import timedelta

from httpx import AsyncClient
from sqlalchemy import select

from app.core.config import get_settings
from app.db.base import utcnow
from app.models import Referral
from app.models.enums import ReferralStatus
from app.services.referral_summary import mask_name
from tests.conftest import MakeUser


def test_mask_name() -> None:
    assert mask_name("Aisha Khan") == "Aisha K."
    assert mask_name("  maria  de la cruz ") == "maria C."
    assert mask_name("Wei") == "Wei"
    assert mask_name("") == "Landed member"


async def test_referrals_requires_auth(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/referrals")).status_code == 401


async def test_empty_summary(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user()
    data = (await client.get("/api/v1/referrals", headers=u.headers)).json()
    base = get_settings().frontend_url.rstrip("/")
    assert data == {"referral_code": u.user.referral_code,
                    "share_url": f"{base}/signup?ref={u.user.referral_code}",
                    "total_referred": 0, "qualified": 0, "rewarded_months": 0,
                    "referrals": []}


async def test_summary_counts_and_masks(
    client: AsyncClient, make_user: MakeUser, db, seeded
) -> None:
    referrer = await make_user()
    names = ["Aisha Khan", "Ravi Patel", "Li Wei"]
    referees = [await make_user(name=n) for n in names]
    for r in referees:
        res = await client.patch("/api/v1/profile",
                                 json={"referral_code": referrer.user.referral_code},
                                 headers=r.headers)
        assert res.status_code == 200, res.text

    # #58: Campus Pass must not qualify referrals. Seed Ravi REWARDED + Li QUALIFIED by hand.
    ravi = await db.scalar(select(Referral).where(Referral.referee_id == referees[1].user.id))
    ravi.status = ReferralStatus.REWARDED
    li = await db.scalar(select(Referral).where(Referral.referee_id == referees[2].user.id))
    li.status = ReferralStatus.QUALIFIED
    redeem = await client.post("/api/v1/billing/campus-pass", json={"code": "YORKU-K7QM-P4XD"},
                               headers=referees[0].headers)
    assert redeem.status_code == 200, redeem.text
    aisha = await db.scalar(select(Referral).where(Referral.referee_id == referees[0].user.id))
    assert aisha.status == ReferralStatus.PENDING
    # Make ordering deterministic: Aisha oldest, Li newest.
    for i, r in enumerate(referees):
        row = await db.scalar(select(Referral).where(Referral.referee_id == r.user.id))
        row.created_at = utcnow() - timedelta(days=10 - i)
    await db.commit()

    # Someone else's referral must not show up.
    other = await make_user()
    await client.patch("/api/v1/profile", json={"referral_code": other.user.referral_code},
                       headers=(await make_user(name="Hidden Person")).headers)

    data = (await client.get("/api/v1/referrals", headers=referrer.headers)).json()
    assert data["total_referred"] == 3
    assert data["qualified"] == 2
    assert data["rewarded_months"] == 1
    entries = data["referrals"]
    assert [e["referee_display_name"] for e in entries] == ["Li W.", "Ravi P.", "Aisha K."]
    assert [e["status"] for e in entries] == ["QUALIFIED", "REWARDED", "PENDING"]
    assert all(e["reward_months"] == 1 for e in entries)
    assert "Khan" not in str(data) and "Patel" not in str(data)
