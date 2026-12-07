"""Billing (K-4.2) + Campus Pass endpoint (K-4.3). Stripe is fully mocked: no network."""

import hashlib
import hmac
import json
import time
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
import stripe
from httpx import AsyncClient
from sqlalchemy import select

from app.core.config import get_settings
from app.db.base import utcnow
from app.models import CampusCode, Referral, Subscription
from app.services import billing_service
from app.services.plans import _aware
from tests.conftest import MakeUser

WEBHOOK_SECRET = "whsec_test_secret"
PERIOD_END = 1_900_000_000  # 2030-03-17


class FakeStripe:
    def __init__(self) -> None:
        self.calls: list[tuple[str, tuple, dict]] = []
        self.fail_with: Exception | None = None

    def _rec(self, name: str, args: tuple, kwargs: dict) -> None:
        self.calls.append((name, args, kwargs))
        if self.fail_with is not None:
            raise self.fail_with

    def names(self) -> list[str]:
        return [c[0] for c in self.calls]

    def last(self, name: str) -> dict:
        return next(kw for n, _, kw in reversed(self.calls) if n == name)


@pytest.fixture
def fake_stripe(monkeypatch: pytest.MonkeyPatch) -> FakeStripe:
    fake = FakeStripe()

    def customer_create(*a: Any, **kw: Any) -> dict:
        fake._rec("Customer.create", a, kw)
        return {"id": "cus_123", "object": "customer"}

    def session_create(*a: Any, **kw: Any) -> dict:
        fake._rec("checkout.Session.create", a, kw)
        return {"id": "cs_123", "url": "https://checkout.stripe.test/c/cs_123"}

    def portal_create(*a: Any, **kw: Any) -> dict:
        fake._rec("billing_portal.Session.create", a, kw)
        return {"id": "bps_123", "url": "https://billing.stripe.test/p/bps_123"}

    def balance_txn(*a: Any, **kw: Any) -> dict:
        fake._rec("Customer.create_balance_transaction", a, kw)
        return {"id": "cbtxn_123"}

    def no_network(*a: Any, **kw: Any) -> None:
        raise AssertionError("tests must never call the real Stripe API")

    monkeypatch.setattr(stripe.Customer, "create", customer_create)
    monkeypatch.setattr(stripe.checkout.Session, "create", session_create)
    monkeypatch.setattr(stripe.billing_portal.Session, "create", portal_create)
    monkeypatch.setattr(stripe.Customer, "create_balance_transaction", balance_txn)
    monkeypatch.setattr(stripe._api_requestor._APIRequestor, "request", no_network)
    monkeypatch.setattr(stripe._api_requestor._APIRequestor, "request_async", no_network)
    return fake


@pytest.fixture
def stripe_config(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "stripe_secret_key", "sk_test_dummy")
    monkeypatch.setattr(settings, "stripe_plus_price_id", "price_plus_monthly")
    monkeypatch.setattr(settings, "stripe_webhook_secret", WEBHOOK_SECRET)
    monkeypatch.setattr(settings, "frontend_url", "https://app.landed.test")


@pytest.fixture
def no_stripe_config(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = get_settings()
    for name in ("stripe_secret_key", "stripe_plus_price_id", "stripe_webhook_secret"):
        monkeypatch.setattr(settings, name, "")


def _sign(payload: str, secret: str = WEBHOOK_SECRET, ts: int | None = None) -> str:
    ts = ts or int(time.time())
    sig = hmac.new(secret.encode(), f"{ts}.{payload}".encode(), hashlib.sha256).hexdigest()
    return f"t={ts},v1={sig}"


async def _send(client: AsyncClient, event_type: str, obj: dict, *,
                event_id: str = "evt_1", sig: str | None = None) -> Any:
    payload = json.dumps({"id": event_id, "object": "event", "type": event_type,
                          "data": {"object": obj}})
    return await client.post(
        "/api/v1/billing/webhook", content=payload,
        headers={"stripe-signature": sig or _sign(payload), "content-type": "application/json"},
    )


async def _sub(db, user_id) -> Subscription:
    db.expire_all()
    return await db.scalar(select(Subscription).where(Subscription.user_id == user_id))


def _checkout_obj(user_id, sub_id: str = "sub_1") -> dict:
    return {"id": "cs_1", "object": "checkout.session", "client_reference_id": str(user_id),
            "metadata": {"user_id": str(user_id)}, "customer": "cus_123",
            "subscription": sub_id, "mode": "subscription"}


def _subscription_obj(status: str, *, sub_id: str = "sub_1", customer: str = "cus_123",
                      legacy_period: bool = False, cancel: bool = False) -> dict:
    obj: dict[str, Any] = {"id": sub_id, "object": "subscription", "customer": customer,
                           "status": status, "cancel_at_period_end": cancel,
                           "items": {"data": [{"id": "si_1",
                                               "current_period_end": PERIOD_END}]}}
    if legacy_period:
        obj["current_period_end"] = PERIOD_END + 3600
        obj["items"] = {"data": [{"id": "si_1"}]}
    return obj


# --------------------------------------------------------------------------- config / auth
async def test_billing_requires_auth(client: AsyncClient) -> None:
    for path in ("checkout", "portal", "campus-pass"):
        r = await client.post(f"/api/v1/billing/{path}", json={"code": "YORKU-K7QM-P4XD"})
        assert r.status_code == 401


async def test_not_configured_returns_503(
    client: AsyncClient, make_user: MakeUser, no_stripe_config, fake_stripe
) -> None:
    u = await make_user()
    for path in ("checkout", "portal"):
        r = await client.post(f"/api/v1/billing/{path}", headers=u.headers)
        assert r.status_code == 503 and r.json()["detail"]["code"] == "BILLING_NOT_CONFIGURED"
    r = await _send(client, "checkout.session.completed", {})
    assert r.status_code == 503
    assert fake_stripe.calls == []


# --------------------------------------------------------------------------- checkout
async def test_checkout_creates_customer_and_session(
    client: AsyncClient, make_user: MakeUser, stripe_config, fake_stripe, db
) -> None:
    u = await make_user(email="aisha@example.com")
    r = await client.post("/api/v1/billing/checkout", headers=u.headers)
    assert r.status_code == 200, r.text
    assert r.json() == {"url": "https://checkout.stripe.test/c/cs_123"}

    cust = fake_stripe.last("Customer.create")
    assert cust["email"] == "aisha@example.com"
    assert cust["metadata"] == {"user_id": str(u.user.id)}
    assert cust["api_key"] == "sk_test_dummy"
    s = fake_stripe.last("checkout.Session.create")
    assert s["mode"] == "subscription" and s["customer"] == "cus_123"
    assert s["line_items"] == [{"price": "price_plus_monthly", "quantity": 1}]
    assert s["client_reference_id"] == str(u.user.id)
    assert s["metadata"] == {"user_id": str(u.user.id)}
    assert s["subscription_data"] == {"metadata": {"user_id": str(u.user.id)}}
    assert s["allow_promotion_codes"] is True
    assert s["success_url"] == "https://app.landed.test/settings?checkout=success"
    assert s["cancel_url"] == "https://app.landed.test/pricing?checkout=cancel"
    assert (await _sub(db, u.user.id)).stripe_customer_id == "cus_123"

    # Second checkout reuses the stored customer.
    r2 = await client.post("/api/v1/billing/checkout", headers=u.headers)
    assert r2.status_code == 200
    assert fake_stripe.names().count("Customer.create") == 1


async def test_checkout_when_already_subscribed(
    client: AsyncClient, make_user: MakeUser, stripe_config, fake_stripe, db
) -> None:
    u = await make_user(tier="PLUS")
    sub = await _sub(db, u.user.id)
    sub.stripe_customer_id, sub.stripe_sub_id = "cus_123", "sub_1"
    await db.commit()
    r = await client.post("/api/v1/billing/checkout", headers=u.headers)
    assert r.status_code == 409 and r.json()["detail"]["code"] == "ALREADY_SUBSCRIBED"
    assert fake_stripe.calls == []


async def test_checkout_stripe_error_is_502(
    client: AsyncClient, make_user: MakeUser, stripe_config, fake_stripe
) -> None:
    u = await make_user()
    fake_stripe.fail_with = stripe.APIConnectionError("down")
    r = await client.post("/api/v1/billing/checkout", headers=u.headers)
    assert r.status_code == 502 and r.json()["detail"]["code"] == "STRIPE_ERROR"


# --------------------------------------------------------------------------- portal
async def test_portal(
    client: AsyncClient, make_user: MakeUser, stripe_config, fake_stripe, db
) -> None:
    u = await make_user()
    r = await client.post("/api/v1/billing/portal", headers=u.headers)
    assert r.status_code == 404 and r.json()["detail"]["code"] == "NO_BILLING_ACCOUNT"

    sub = await _sub(db, u.user.id)
    sub.stripe_customer_id = "cus_123"
    await db.commit()
    r = await client.post("/api/v1/billing/portal", headers=u.headers)
    assert r.status_code == 200 and r.json()["url"].startswith("https://billing.stripe.test/")
    p = fake_stripe.last("billing_portal.Session.create")
    assert p["customer"] == "cus_123"
    assert p["return_url"] == "https://app.landed.test/settings"


# --------------------------------------------------------------------------- webhook security
async def test_webhook_rejects_bad_signatures(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    u = await make_user()
    obj = _checkout_obj(u.user.id)
    payload = json.dumps({"id": "evt", "type": "checkout.session.completed",
                          "data": {"object": obj}})
    url = "/api/v1/billing/webhook"
    cases = [
        {},  # missing header
        {"stripe-signature": "garbage"},
        {"stripe-signature": _sign(payload, secret="whsec_wrong")},
        {"stripe-signature": _sign(payload, ts=int(time.time()) - 3600)},  # replay window
    ]
    for headers in cases:
        r = await client.post(url, content=payload, headers=headers)
        assert r.status_code == 400 and r.json()["detail"]["code"] == "INVALID_SIGNATURE"
    # Signature over a different body (tampered payload).
    r = await client.post(url, content=payload.replace("cus_123", "cus_evil"),
                          headers={"stripe-signature": _sign(payload)})
    assert r.status_code == 400
    assert (await _sub(db, u.user.id)).tier == "FREE"


async def test_unknown_event_acknowledged(client: AsyncClient, stripe_config) -> None:
    r = await _send(client, "invoice.paid", {"id": "in_1"})
    assert r.status_code == 200 and r.json() == {"received": True}


# --------------------------------------------------------------------------- webhook lifecycle
async def test_checkout_completed_activates_plus_idempotently(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    u = await make_user()
    for _ in range(2):  # replay
        r = await _send(client, "checkout.session.completed", _checkout_obj(u.user.id))
        assert r.status_code == 200 and r.json() == {"received": True}
        sub = await _sub(db, u.user.id)
        assert (sub.tier, sub.status) == ("PLUS", "ACTIVE")
        assert (sub.stripe_customer_id, sub.stripe_sub_id) == ("cus_123", "sub_1")
    me = (await client.get("/api/v1/auth/me", headers=u.headers)).json()
    assert me["tier"] == "PLUS" and me["plan"]["is_plus"] is True


async def test_checkout_completed_via_metadata_only(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    u = await make_user()
    obj = _checkout_obj(u.user.id)
    obj["client_reference_id"] = None
    assert (await _send(client, "checkout.session.completed", obj)).status_code == 200
    assert (await _sub(db, u.user.id)).tier == "PLUS"


async def test_checkout_completed_clears_expired_campus_period(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    u = await make_user(tier="CAMPUS_PASS")
    sub = await _sub(db, u.user.id)
    sub.current_period_end = utcnow() - timedelta(days=1)
    await db.commit()
    await _send(client, "checkout.session.completed", _checkout_obj(u.user.id))
    me = (await client.get("/api/v1/auth/me", headers=u.headers)).json()
    assert me["tier"] == "PLUS"


async def test_checkout_completed_qualifies_referral(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    referrer, referee = await make_user(), await make_user()
    r = await client.patch("/api/v1/profile", json={"referral_code": referrer.user.referral_code},
                           headers=referee.headers)
    assert r.status_code == 200
    await _send(client, "checkout.session.completed", _checkout_obj(referee.user.id))
    await _send(client, "checkout.session.completed", _checkout_obj(referee.user.id))  # replay
    ref = await db.scalar(select(Referral).where(Referral.referee_id == referee.user.id))
    assert ref.status == "REWARDED"
    me = (await client.get("/api/v1/auth/me", headers=referrer.headers)).json()
    assert me["tier"] == "PLUS"


async def test_subscription_updated_maps_status_and_period(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    u = await make_user()
    await _send(client, "checkout.session.completed", _checkout_obj(u.user.id))

    expected_end = datetime.fromtimestamp(PERIOD_END, UTC)
    for _ in range(2):  # idempotent
        r = await _send(client, "customer.subscription.updated",
                        _subscription_obj("active", cancel=True))
        assert r.status_code == 200
        sub = await _sub(db, u.user.id)
        assert sub.status == "ACTIVE" and sub.cancel_at_period_end is True
        assert _aware(sub.current_period_end) == expected_end

    # Legacy API versions: current_period_end on the subscription itself.
    await _send(client, "customer.subscription.updated",
                _subscription_obj("active", legacy_period=True))
    sub = await _sub(db, u.user.id)
    assert _aware(sub.current_period_end) == expected_end + timedelta(hours=1)
    assert sub.cancel_at_period_end is False

    for stripe_status, ours in [("trialing", "TRIALING"), ("past_due", "PAST_DUE"),
                                ("unpaid", "PAST_DUE"), ("incomplete", "PAST_DUE"),
                                ("active", "ACTIVE"), ("incomplete_expired", "CANCELED"),
                                ("canceled", "CANCELED")]:
        await _send(client, "customer.subscription.updated", _subscription_obj(stripe_status))
        assert (await _sub(db, u.user.id)).status == ours, stripe_status


async def test_subscription_created_found_by_customer(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    u = await make_user()
    sub = await _sub(db, u.user.id)
    sub.stripe_customer_id = "cus_123"
    await db.commit()
    await _send(client, "customer.subscription.created", _subscription_obj("trialing"))
    sub = await _sub(db, u.user.id)
    assert (sub.tier, sub.status, sub.stripe_sub_id) == ("PLUS", "TRIALING", "sub_1")


async def test_subscription_deleted_downgrades_keeps_customer(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    u = await make_user()
    await _send(client, "checkout.session.completed", _checkout_obj(u.user.id))
    for _ in range(2):  # replay
        r = await _send(client, "customer.subscription.deleted", _subscription_obj("canceled"))
        assert r.status_code == 200
        sub = await _sub(db, u.user.id)
        assert (sub.tier, sub.status, sub.stripe_sub_id) == ("FREE", "CANCELED", None)
        assert sub.stripe_customer_id == "cus_123"
    me = (await client.get("/api/v1/auth/me", headers=u.headers)).json()
    assert me["tier"] == "FREE"


async def test_stale_delete_does_not_cancel_new_subscription(
    client: AsyncClient, make_user: MakeUser, stripe_config, db
) -> None:
    u = await make_user()
    await _send(client, "checkout.session.completed", _checkout_obj(u.user.id, "sub_new"))
    await _send(client, "customer.subscription.deleted",
                _subscription_obj("canceled", sub_id="sub_old"))
    sub = await _sub(db, u.user.id)
    assert (sub.tier, sub.status, sub.stripe_sub_id) == ("PLUS", "ACTIVE", "sub_new")


# --------------------------------------------------------------------------- referral credit
async def test_credit_referral_month(
    make_user: MakeUser, stripe_config, fake_stripe, db
) -> None:
    free = await make_user()
    assert await billing_service.credit_referral_month(db, free.user) is False

    paid = await make_user(tier="PLUS")
    sub = await _sub(db, paid.user.id)
    sub.stripe_customer_id, sub.stripe_sub_id = "cus_paid", "sub_paid"
    await db.commit()
    assert await billing_service.credit_referral_month(db, paid.user) is True
    name, args, kw = fake_stripe.calls[-1]
    assert name == "Customer.create_balance_transaction" and args == ("cus_paid",)
    assert kw["amount"] == -599 and kw["currency"] == "cad"
    assert kw["description"] == "Landed referral reward: 1 free month"
    assert len(fake_stripe.calls) == 1

    fake_stripe.fail_with = stripe.APIConnectionError("down")
    assert await billing_service.credit_referral_month(db, paid.user) is False


async def test_credit_referral_month_unconfigured(
    make_user: MakeUser, no_stripe_config, fake_stripe, db
) -> None:
    paid = await make_user(tier="PLUS")
    sub = await _sub(db, paid.user.id)
    sub.stripe_customer_id, sub.stripe_sub_id = "cus_paid", "sub_paid"
    await db.commit()
    assert await billing_service.credit_referral_month(db, paid.user) is False
    assert fake_stripe.calls == []


# --------------------------------------------------------------------------- campus pass
async def test_campus_pass_redeem_york(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    u = await make_user()
    before = utcnow()
    r = await client.post("/api/v1/billing/campus-pass", json={"code": " yorku-k7qm-p4xd "},
                          headers=u.headers)
    assert r.status_code == 200, r.text
    data = r.json()
    code = await db.scalar(select(CampusCode).where(CampusCode.code == "YORKU-K7QM-P4XD"))
    assert data["school_name"] == code.school_name
    ends = datetime.fromisoformat(data["trial_ends_at"])
    assert timedelta(days=89, hours=23) < ends - before <= timedelta(days=90, minutes=1)
    assert data["plan"]["tier"] == "CAMPUS_PASS" and data["plan"]["is_plus"] is True
    assert data["plan"]["status"] == "TRIALING"
    assert code.used_count == 1

    again = await client.post("/api/v1/billing/campus-pass", json={"code": "TMU-9RHT-B3WN"},
                              headers=u.headers)
    assert again.status_code == 409
    assert again.json()["detail"]["code"] == "CAMPUS_PASS_ALREADY_USED"


async def test_campus_pass_errors(
    client: AsyncClient, make_user: MakeUser, seeded, db
) -> None:
    u = await make_user()
    r = await client.post("/api/v1/billing/campus-pass", json={"code": "NOPE2026"},
                          headers=u.headers)
    assert r.status_code == 404 and r.json()["detail"]["code"] == "CAMPUS_CODE_INVALID"

    code = await db.scalar(select(CampusCode).where(CampusCode.code == "SENECA-5JZC-V8EK"))
    code.max_uses, code.used_count = 1, 1
    await db.commit()
    r = await client.post("/api/v1/billing/campus-pass", json={"code": "SENECA-5JZC-V8EK"},
                          headers=u.headers)
    assert r.status_code == 409 and r.json()["detail"]["code"] == "CAMPUS_CODE_UNAVAILABLE"

    plus = await make_user(tier="PLUS")
    sub = await _sub(db, plus.user.id)
    sub.stripe_sub_id = "sub_x"
    await db.commit()
    r = await client.post("/api/v1/billing/campus-pass", json={"code": "YORKU-K7QM-P4XD"},
                          headers=plus.headers)
    assert r.status_code == 409 and r.json()["detail"]["code"] == "ALREADY_PLUS"


async def test_campus_pass_rate_limited(
    client: AsyncClient, make_user: MakeUser, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_campus_pass_per_hour", 3)
    u = await make_user()
    codes = [(await client.post("/api/v1/billing/campus-pass", json={"code": "BAD123"},
                                headers=u.headers)).status_code for _ in range(4)]
    assert codes == [404, 404, 404, 429]


async def test_campus_pass_ip_ceiling_covers_many_accounts(
    client: AsyncClient, make_user: MakeUser, monkeypatch: pytest.MonkeyPatch
) -> None:
    """New accounts must not each get a fresh budget. The network shares one ceiling."""
    monkeypatch.setattr(get_settings(), "rate_limit_campus_pass_per_hour", 100)
    monkeypatch.setattr(get_settings(), "rate_limit_campus_pass_ip_per_hour", 3)
    codes = []
    for _ in range(4):
        user = await make_user()
        codes.append((await client.post(
            "/api/v1/billing/campus-pass", json={"code": "BAD123"}, headers=user.headers
        )).status_code)
    assert codes == [404, 404, 404, 429]


async def test_campus_pass_limit_is_per_user_on_a_shared_ip(
    client: AsyncClient, make_user: MakeUser, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_campus_pass_per_hour", 1)
    first = await make_user()
    second = await make_user()
    assert (await client.post("/api/v1/billing/campus-pass", json={"code": "BAD123"},
                              headers=first.headers)).status_code == 404
    blocked = await client.post("/api/v1/billing/campus-pass", json={"code": "BAD123"},
                                headers=first.headers)
    assert blocked.status_code == 429
    assert (await client.post("/api/v1/billing/campus-pass", json={"code": "BAD123"},
                              headers=second.headers)).status_code == 404


def test_status_map_covers_stripe_statuses() -> None:
    assert set(billing_service._STATUS_MAP) == {
        "active", "trialing", "past_due", "unpaid", "canceled", "incomplete_expired",
        "incomplete"}
