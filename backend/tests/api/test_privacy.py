from datetime import timedelta
from unittest.mock import AsyncMock, MagicMock

import pytest
import stripe
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

import tests.conftest as cf
from app.core.config import get_settings
from app.core.security import create_refresh_token, decode_token
from app.core.store import get_store
from app.db.base import utcnow
from app.models import (
    BudgetEntry,
    ChecklistItem,
    ConsentPreference,
    CreditAccount,
    CreditPayment,
    LandlordReport,
    Lesson,
    PartnerClick,
    PartnerOffer,
    Referral,
    StripeCancellation,
    Subscription,
    User,
    UserChecklistProgress,
    UserLessonProgress,
)
from app.models.enums import (
    BudgetEntryType,
    CreditAccountType,
    Milestone,
    PartnerCategory,
    PaymentStatus,
    ReferralStatus,
)
from app.services import cancellation_service
from tests.conftest import MakeUser


def _snapshot(name: str) -> dict:
    return {
        "full_name": name, "generated_at": utcnow().isoformat(), "verification_id": "LND-1",
        "readiness_tier": "BUILDING", "months_on_time": 3, "total_payments": 3,
        "on_time_rate": 1.0,
        "accounts": [{"type": "PHONE_BILL", "provider_name": "Fido", "months_reported": 3,
                      "months_on_time": 3}],
    }


async def _populate(db: AsyncSession, owner: cf.TestUser, other: cf.TestUser) -> dict:
    """Give `owner` one row in every domain, and `other` a parallel set (isolation check)."""
    item = ChecklistItem(slug="get-sin", milestone=Milestone.WEEK_1, sort_order=1,
                         title_key="t", desc_key="d")
    lesson = Lesson(slug="credit-101", module=1, sort_order=1, title_key="t", summary_key="s",
                    content_key="c")
    offer = PartnerOffer(name="Northstar Bank", category=PartnerCategory.BANK, tagline_key="n",
                         cta_url="https://example.com/n")
    db.add_all([item, lesson, offer])
    await db.flush()
    ids: dict = {}
    for u, tag in ((owner, "owner"), (other, "other")):
        uid = u.user.id
        acct = CreditAccount(user_id=uid, type=CreditAccountType.PHONE_BILL,
                             provider_name=f"Fido-{tag}", monthly_amount_cents=4500,
                             billing_day=5)
        db.add(acct)
        await db.flush()
        db.add_all([
            UserChecklistProgress(user_id=uid, item_id=item.id, completed=True,
                                  completed_at=utcnow(), notes=f"note-{tag}"),
            UserLessonProgress(user_id=uid, lesson_id=lesson.id, completed=True, quiz_score=3),
            CreditPayment(credit_account_id=acct.id, user_id=uid, period_month="2026-09",
                          amount_cents=4500, status=PaymentStatus.ON_TIME),
            LandlordReport(user_id=uid, verify_token=f"tok-{tag}", snapshot_json=_snapshot(tag),
                           expires_at=utcnow() + timedelta(days=30)),
            BudgetEntry(user_id=uid, month="2026-09", category="RENT",
                        entry_type=BudgetEntryType.EXPENSE, amount_cents=120000,
                        label=f"rent-{tag}"),
            PartnerClick(offer_id=offer.id, user_id=uid),
            PartnerClick(offer_id=offer.id, user_id=None),
        ])
        ids[tag] = {"account": acct.id}
    await db.commit()
    return {"offer_id": offer.id, **ids}


async def test_privacy_requires_auth(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/privacy/consents")).status_code == 401
    assert (await client.patch("/api/v1/privacy/consents", json={})).status_code == 401
    assert (await client.get("/api/v1/privacy/export")).status_code == 401
    assert (await client.delete("/api/v1/privacy/account")).status_code == 401


async def test_consents_default_and_partial_update(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    u = await make_user()
    r = await client.get("/api/v1/privacy/consents", headers=u.headers)
    assert r.status_code == 200, r.text
    before = r.json()
    assert before["analytics_opt_in"] is False and before["partner_offers_opt_in"] is False
    assert before["email_reminders"] is False  # never pre-ticked (#64)

    r = await client.patch("/api/v1/privacy/consents", json={"analytics_opt_in": True},
                           headers=u.headers)
    assert r.status_code == 200, r.text
    after = r.json()
    assert after["analytics_opt_in"] is True
    assert after["partner_offers_opt_in"] is False and after["email_reminders"] is False
    assert after["updated_at"] > before["updated_at"]

    r = await client.patch("/api/v1/privacy/consents", json={"email_reminders": True},
                           headers=u.headers)
    assert r.json()["analytics_opt_in"] is True and r.json()["email_reminders"] is True
    again = (await client.get("/api/v1/privacy/consents", headers=u.headers)).json()
    assert again["analytics_opt_in"] is True and again["email_reminders"] is True


async def test_consents_row_created_if_missing(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    u = await make_user()
    await db.delete(await db.scalar(
        select(ConsentPreference).where(ConsentPreference.user_id == u.user.id)))
    await db.commit()
    r = await client.get("/api/v1/privacy/consents", headers=u.headers)
    assert r.status_code == 200 and r.json()["email_reminders"] is False
    count = await db.scalar(select(func.count(ConsentPreference.id))
                            .where(ConsentPreference.user_id == u.user.id))
    assert count == 1


async def test_export_complete_and_isolated(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    owner = await make_user(name="Aisha Karimi")
    other = await make_user(name="Bob Other")
    referee = await make_user(name="Reza Tehrani")
    await _populate(db, owner, other)
    db.add_all([
        Referral(referrer_id=owner.user.id, referee_id=referee.user.id,
                 status=ReferralStatus.REWARDED),
        Referral(referrer_id=other.user.id, referee_id=owner.user.id),  # owner is referee
    ])
    await db.commit()

    r = await client.get("/api/v1/privacy/export", headers=owner.headers)
    assert r.status_code == 200, r.text
    today = utcnow().strftime("%Y%m%d")
    assert r.headers["content-disposition"] == (
        f'attachment; filename="landed-export-{today}.json"')
    data = r.json()

    assert data["profile"]["id"] == str(owner.user.id)
    assert data["profile"]["email"] == owner.user.email
    assert data["plan"]["tier"] == "FREE"
    assert data["consents"]["email_reminders"] is False
    assert data["checklist_progress"] == [
        {"item_slug": "get-sin", "completed": True,
         "completed_at": data["checklist_progress"][0]["completed_at"], "notes": "note-owner"}]
    assert data["lesson_progress"][0]["lesson_slug"] == "credit-101"
    assert data["lesson_progress"][0]["quiz_score"] == 3
    assert [a["provider_name"] for a in data["credit_accounts"]] == ["Fido-owner"]
    assert len(data["credit_payments"]) == 1
    assert data["credit_payments"][0]["period_month"] == "2026-09"
    [report] = data["landlord_reports"]
    assert report["verify_token"] == "tok-owner" and report["status"] == "ACTIVE"
    assert report["verify_url"] == f"{get_settings().frontend_url}/verify/tok-owner"
    assert report["snapshot"]["full_name"] == "owner"
    assert [b["label"] for b in data["budget_entries"]] == ["rent-owner"]
    assert len(data["referrals"]) == 1
    assert data["referrals"][0]["referee_display_name"] == "Reza T."
    assert data["referrals"][0]["status"] == "REWARDED"
    assert [c["partner_name"] for c in data["partner_clicks"]] == ["Northstar Bank"]

    blob = r.text
    for leaked in ("other", "Bob Other", other.user.email, str(other.user.id)):
        assert leaked not in blob


async def test_export_report_statuses(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    u = await make_user()
    now = utcnow()
    db.add_all([
        LandlordReport(user_id=u.user.id, verify_token="t-exp", snapshot_json=_snapshot("x"),
                       expires_at=now - timedelta(days=1)),
        LandlordReport(user_id=u.user.id, verify_token="t-rev", snapshot_json=_snapshot("x"),
                       expires_at=now + timedelta(days=1), revoked_at=now),
    ])
    await db.commit()
    data = (await client.get("/api/v1/privacy/export", headers=u.headers)).json()
    statuses = {r["verify_token"]: r["status"] for r in data["landlord_reports"]}
    assert statuses == {"t-exp": "EXPIRED", "t-rev": "REVOKED"}


async def test_delete_account_cascades_and_anonymizes(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession
) -> None:
    owner = await make_user()
    other = await make_user()
    referee = await make_user()
    data = await _populate(db, owner, other)
    db.add_all([
        Referral(referrer_id=owner.user.id, referee_id=referee.user.id),
        Referral(referrer_id=other.user.id, referee_id=owner.user.id),
    ])
    (await db.get(User, referee.user.id)).referred_by_id = owner.user.id
    await db.commit()
    uid = owner.user.id

    refresh, _ = create_refresh_token(uid, owner.user.password_hash)
    cookie_name = get_settings().refresh_cookie_name
    r = await client.delete("/api/v1/privacy/account", headers={
        **owner.headers, "Cookie": f"{cookie_name}={refresh}"})
    assert r.status_code == 200, r.text
    assert r.json() == {"subscription_cancellation": "none"}
    set_cookie = r.headers.get("set-cookie", "")
    assert f"{cookie_name}=" in set_cookie and "Max-Age=0" in set_cookie
    # Refresh token revoked.
    jti = decode_token(refresh, "refresh").jti
    assert await get_store().has_flag(f"revoked-refresh:{jti}")

    # Old access token rejected.
    me = await client.get("/api/v1/auth/me", headers=owner.headers)
    assert me.status_code == 401 and me.json()["detail"]["code"] == "INVALID_TOKEN"

    db.expire_all()
    assert await db.get(User, uid) is None
    for model in (Subscription, ConsentPreference, UserChecklistProgress, UserLessonProgress,
                  CreditAccount, CreditPayment, LandlordReport, BudgetEntry):
        n = await db.scalar(select(func.count()).select_from(model).where(model.user_id == uid))
        assert n == 0, model.__name__
    refs = await db.scalar(select(func.count(Referral.id)).where(
        (Referral.referrer_id == uid) | (Referral.referee_id == uid)))
    assert refs == 0
    # Partner clicks survive, anonymized: owner's 1 attributed + 1 anonymous are kept.
    offer_clicks = (await db.scalars(
        select(PartnerClick).where(PartnerClick.offer_id == data["offer_id"]))).all()
    assert len(offer_clicks) == 4
    assert {c.user_id for c in offer_clicks} == {None, other.user.id}
    # Other users' data is untouched.
    assert await db.get(User, other.user.id) is not None
    assert await db.get(CreditAccount, data["other"]["account"]) is not None
    assert (await db.get(User, referee.user.id)).referred_by_id is None


@pytest.fixture
def stripe_cancel(monkeypatch: pytest.MonkeyPatch) -> MagicMock:
    mock = MagicMock()
    monkeypatch.setattr(stripe.Subscription, "cancel", mock)
    return mock


async def _make_paid(db: AsyncSession, u: cf.TestUser) -> None:
    sub = await db.scalar(select(Subscription).where(Subscription.user_id == u.user.id))
    sub.tier, sub.stripe_sub_id = "PLUS", f"sub_{u.user.id.hex[:8]}"
    sub.current_period_end = utcnow() + timedelta(days=10)
    await db.commit()


async def _delete(client: AsyncClient, u: cf.TestUser) -> str:
    r = await client.delete("/api/v1/privacy/account", headers=u.headers)
    assert r.status_code == 200, r.text
    return r.json()["subscription_cancellation"]


async def _owed(db: AsyncSession) -> list[StripeCancellation]:
    db.expire_all()
    return list(await db.scalars(select(StripeCancellation)))


async def test_delete_cancels_stripe_subscription(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession,
    stripe_cancel: MagicMock, monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(get_settings(), "stripe_secret_key", "sk_test_x")
    u = await make_user()
    await _make_paid(db, u)
    assert await _delete(client, u) == "confirmed"
    stripe_cancel.assert_called_once_with(f"sub_{u.user.id.hex[:8]}", api_key="sk_test_x")
    assert await _owed(db) == []


async def test_delete_during_stripe_outage_keeps_the_cancellation_until_it_succeeds(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession, session_factory,
    stripe_cancel: MagicMock, monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(get_settings(), "stripe_secret_key", "sk_test_x")
    stripe_cancel.side_effect = stripe.APIConnectionError("stripe down")
    u = await make_user()
    await _make_paid(db, u)
    assert await _delete(client, u) == "pending"
    (row,) = await _owed(db)
    assert await db.get(User, u.user.id) is None
    assert (row.stripe_sub_id, row.attempts) == (f"sub_{u.user.id.hex[:8]}", 1)
    assert row.last_error == "APIConnectionError"

    # Not due yet: nothing is sent.
    assert await cancellation_service.retry_due(session_factory) == 0
    assert stripe_cancel.call_count == 1

    stripe_cancel.side_effect = None
    later = utcnow() + timedelta(minutes=6)
    assert await cancellation_service.retry_due(session_factory, later) == 1
    assert stripe_cancel.call_count == 2
    assert await _owed(db) == []


async def test_delete_without_stripe_key_stays_pending(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession,
    stripe_cancel: MagicMock, monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(get_settings(), "stripe_secret_key", "")
    paid = await make_user()
    await _make_paid(db, paid)
    assert await _delete(client, paid) == "pending"
    assert len(await _owed(db)) == 1
    assert await _delete(client, await make_user()) == "none"
    stripe_cancel.assert_not_called()


@pytest.mark.parametrize(("state", "result"), [("canceled", "confirmed"), ("active", "pending")])
async def test_refused_cancel_only_counts_when_stripe_shows_it_ended(
    client: AsyncClient, make_user: MakeUser, db: AsyncSession, state: str, result: str,
    stripe_cancel: MagicMock, monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Already cancelled is fine; a wrong key or test/live mix-up must not look like success."""
    monkeypatch.setattr(get_settings(), "stripe_secret_key", "sk_test_x")
    stripe_cancel.side_effect = stripe.InvalidRequestError("No such subscription", "id")
    monkeypatch.setattr(stripe.Subscription, "retrieve", MagicMock(
        return_value=MagicMock(status=state)))
    u = await make_user()
    await _make_paid(db, u)
    assert await _delete(client, u) == result


async def test_repeated_failures_alert_maintainers_and_back_off(
    db: AsyncSession, session_factory, stripe_cancel: MagicMock,
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture,
) -> None:
    monkeypatch.setattr(get_settings(), "stripe_secret_key", "sk_test_x")
    monkeypatch.setattr(get_settings(), "alert_email", "ops@example.com")
    stripe_cancel.side_effect = stripe.APIConnectionError("stripe down")
    send = AsyncMock()
    monkeypatch.setattr(cancellation_service.email_service, "send_email", send)
    cancellation_service.queue(db, "sub_stuck")
    await db.commit()

    now = utcnow() + timedelta(days=1)
    for attempt in range(1, 8):
        (row,) = await _owed(db)
        row.next_attempt_at = utcnow()
        await db.commit()
        await cancellation_service.retry_due(session_factory, utcnow())
        # The third failure warns a person, then about once a day.
        assert send.await_count == (0 if attempt < 3 else 1 if attempt < 7 else 2)
    assert send.await_args.args[0] == "ops@example.com"
    assert "sub_stuck" in send.await_args.args[2]
    assert "cancel it in the Stripe dashboard" in caplog.text
    (row,) = await _owed(db)
    assert row.attempts == 7
    assert row.next_attempt_at.replace(tzinfo=None) <= now.replace(tzinfo=None)
