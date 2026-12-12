import uuid

from httpx import AsyncClient

from app.db.base import utcnow
from app.services.credit_engine import month_str, today_month
from tests.conftest import BackdateAccount, MakeUser

API = "/api/v1/credit"
FIDO = {"type": "PHONE_BILL", "provider_name": "Fido", "monthly_amount_cents": 4500,
        "billing_day": 15}


def month(offset: int = 0) -> str:
    """Current month + offset, e.g. month(-1) is last month."""
    return month_str(today_month(utcnow().date()) + offset)


async def _account(client: AsyncClient, headers: dict, body: dict | None = None) -> dict:
    r = await client.post(f"{API}/accounts", json=body or FIDO, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


async def _pay(client: AsyncClient, headers: dict, account_id: str, period: str,
               status: str = "ON_TIME", amount: int = 4500):
    return await client.post(f"{API}/payments", headers=headers, json={
        "credit_account_id": account_id, "period_month": period, "amount_cents": amount,
        "status": status})


async def test_requires_auth(client: AsyncClient) -> None:
    assert (await client.get(f"{API}/overview")).status_code == 401
    assert (await client.post(f"{API}/accounts", json=FIDO)).status_code == 401
    assert (await client.post(f"{API}/payments", json={})).status_code == 401


async def test_free_user_gets_sample_preview(client: AsyncClient, make_user: MakeUser) -> None:
    # Another (Plus) user's data must never leak into the preview.
    plus = await make_user(tier="PLUS")
    acct = await _account(client, plus.headers)
    await _pay(client, plus.headers, acct["id"], month())

    free = await make_user()
    r = await client.get(f"{API}/overview", headers=free.headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["preview"] is True and data["is_plus"] is False
    assert data["accounts"] == [] and data["recent_payments"] == []
    assert data["readiness_tier"] == "BUILDING"
    assert data["on_time_streak_months"] == 3 and data["reported_months"] == 3
    lo, hi = data["score_range"]
    assert 300 <= lo < hi <= 900
    assert len(data["trajectory"]) == 13 and len(data["factors"]) == 4
    assert data["bureau_badge"].startswith("Not reported to credit bureaus yet")


async def test_free_user_cannot_write(client: AsyncClient, make_user: MakeUser) -> None:
    free = await make_user()
    r = await client.post(f"{API}/accounts", json=FIDO, headers=free.headers)
    assert r.status_code == 403 and r.json()["detail"]["code"] == "PLUS_REQUIRED"
    fake = str(uuid.uuid4())
    r = await client.patch(f"{API}/accounts/{fake}", json={"active": False},
                           headers=free.headers)
    assert r.status_code == 403
    r = await _pay(client, free.headers, fake, month())
    assert r.status_code == 403 and r.json()["detail"]["code"] == "PLUS_REQUIRED"


async def test_plus_empty_overview(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(tier="CAMPUS_PASS")
    data = (await client.get(f"{API}/overview", headers=u.headers)).json()
    assert data["is_plus"] is True and data["preview"] is False
    assert data["readiness_tier"] == "NO_FILE" and data["score_range"] is None
    assert data["accounts"] == [] and data["on_time_rate"] == 0.0


async def test_fido_three_months_streak(
    client: AsyncClient, make_user: MakeUser, backdate_account: BackdateAccount
) -> None:
    u = await make_user(tier="PLUS")
    acct = await _account(client, u.headers)
    await backdate_account(acct["id"], 2)
    assert acct["provider_name"] == "Fido" and acct["active"] is True
    for offset in (-2, -1, 0):
        r = await _pay(client, u.headers, acct["id"], month(offset))
        assert r.status_code == 201, r.text
        body = r.json()
        assert body["reported_to_bureau"] is True and body["reported_at"] is not None
        assert body["status"] == "ON_TIME" and body["credit_account_id"] == acct["id"]
    data = (await client.get(f"{API}/overview", headers=u.headers)).json()
    assert data["on_time_streak_months"] == 3 and data["reported_months"] == 3
    assert data["readiness_tier"] == "BUILDING" and data["on_time_rate"] == 1.0
    assert [p["period_month"] for p in data["recent_payments"]] == [
        month(0), month(-1), month(-2)]
    assert len(data["accounts"]) == 1
    past = [p for p in data["trajectory"] if not p["projected"]]
    assert [p["tier"] for p in past] == ["THIN_FILE", "THIN_FILE", "BUILDING"]
    assert data["trajectory"][-1]["month_index"] == 12


async def test_late_payment_breaks_streak(
    client: AsyncClient, make_user: MakeUser, backdate_account: BackdateAccount
) -> None:
    u = await make_user(tier="PLUS")
    acct = await _account(client, u.headers)
    await backdate_account(acct["id"], 2)
    await _pay(client, u.headers, acct["id"], month(-2))
    await _pay(client, u.headers, acct["id"], month(-1), status="LATE")
    await _pay(client, u.headers, acct["id"], month(0))
    data = (await client.get(f"{API}/overview", headers=u.headers)).json()
    assert data["on_time_streak_months"] == 1
    assert abs(data["on_time_rate"] - 2 / 3) < 1e-3


async def test_recent_payments_capped_at_12(
    client: AsyncClient, make_user: MakeUser, backdate_account: BackdateAccount
) -> None:
    u = await make_user(tier="PLUS")
    acct = await _account(client, u.headers)
    await backdate_account(acct["id"], 13)
    for offset in range(-13, 1):
        assert (await _pay(client, u.headers, acct["id"], month(offset))).status_code == 201
    data = (await client.get(f"{API}/overview", headers=u.headers)).json()
    assert len(data["recent_payments"]) == 12
    assert data["recent_payments"][0]["period_month"] == month(0)
    assert data["reported_months"] == 14


async def test_rejects_months_before_the_account_was_added(
    client: AsyncClient, make_user: MakeUser, backdate_account: BackdateAccount
) -> None:
    """#55: a landlord report must not show a year of on-time payments logged in seconds."""
    u = await make_user(tier="PLUS")
    acct = await _account(client, u.headers)
    for offset in (-1, -12):
        r = await _pay(client, u.headers, acct["id"], month(offset))
        assert r.status_code == 422 and r.json()["detail"]["code"] == "INVALID_PERIOD", r.text
    assert (await _pay(client, u.headers, acct["id"], month())).status_code == 201
    data = (await client.get(f"{API}/overview", headers=u.headers)).json()
    assert data["reported_months"] == 1 and data["on_time_streak_months"] == 1

    # Months since the account was added can still be caught up.
    await backdate_account(acct["id"], 2)
    assert (await _pay(client, u.headers, acct["id"], month(-2))).status_code == 201
    assert (await _pay(client, u.headers, acct["id"], month(-3))).status_code == 422


async def test_carrier_and_secured_validation(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(tier="PLUS")
    bad = await client.post(f"{API}/accounts", headers=u.headers,
                            json={**FIDO, "provider_name": "Verizon"})
    assert bad.status_code == 422 and bad.json()["detail"]["code"] == "UNSUPPORTED_CARRIER"
    ok = await _account(client, u.headers, {**FIDO, "provider_name": " virgin plus "})
    assert ok["provider_name"] == "Virgin Plus"

    secured = {"type": "SECURED_LINE", "provider_name": "Landed Builder",
               "monthly_amount_cents": 2000, "billing_day": 1}
    r = await client.post(f"{API}/accounts", json=secured, headers=u.headers)
    assert r.status_code == 422 and r.json()["detail"]["code"] == "INVALID_SECURED_AMOUNT"
    r = await client.post(f"{API}/accounts", json={**secured, "monthly_amount_cents": 10_001},
                          headers=u.headers)
    assert r.json()["detail"]["code"] == "INVALID_SECURED_AMOUNT"
    line = await _account(client, u.headers, {**secured, "monthly_amount_cents": 5000})
    assert line["type"] == "SECURED_LINE"

    # Schema-level validation errors.
    r = await client.post(f"{API}/accounts", json={**FIDO, "billing_day": 31}, headers=u.headers)
    assert r.status_code == 422 and r.json()["detail"]["code"] == "VALIDATION_ERROR"
    r = await client.post(f"{API}/accounts", json={**FIDO, "type": "MORTGAGE"},
                          headers=u.headers)
    assert r.status_code == 422


async def test_patch_account(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(tier="PLUS")
    acct = await _account(client, u.headers)
    r = await client.patch(f"{API}/accounts/{acct['id']}", headers=u.headers,
                           json={"provider_name": "rogers", "monthly_amount_cents": 6000,
                                 "billing_day": 3})
    assert r.status_code == 200, r.text
    assert r.json()["provider_name"] == "Rogers" and r.json()["billing_day"] == 3
    r = await client.patch(f"{API}/accounts/{acct['id']}", headers=u.headers,
                           json={"provider_name": "AT&T"})
    assert r.status_code == 422 and r.json()["detail"]["code"] == "UNSUPPORTED_CARRIER"

    line = await _account(client, u.headers, {"type": "SECURED_LINE", "provider_name": "Builder",
                                              "monthly_amount_cents": 2500, "billing_day": 1})
    r = await client.patch(f"{API}/accounts/{line['id']}", headers=u.headers,
                           json={"monthly_amount_cents": 20_000})
    assert r.status_code == 422 and r.json()["detail"]["code"] == "INVALID_SECURED_AMOUNT"

    r = await client.patch(f"{API}/accounts/{uuid.uuid4()}", json={}, headers=u.headers)
    assert r.status_code == 404 and r.json()["detail"]["code"] == "CREDIT_ACCOUNT_NOT_FOUND"


async def test_inactive_account_rejects_payments(client: AsyncClient, make_user: MakeUser
                                                 ) -> None:
    u = await make_user(tier="PLUS")
    acct = await _account(client, u.headers)
    r = await client.patch(f"{API}/accounts/{acct['id']}", json={"active": False},
                           headers=u.headers)
    assert r.json()["active"] is False
    r = await _pay(client, u.headers, acct["id"], month())
    assert r.status_code == 409 and r.json()["detail"]["code"] == "CREDIT_ACCOUNT_INACTIVE"


async def test_payment_errors(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(tier="PLUS")
    acct = await _account(client, u.headers)
    assert (await _pay(client, u.headers, acct["id"], month())).status_code == 201
    dup = await _pay(client, u.headers, acct["id"], month(), status="LATE")
    assert dup.status_code == 409 and dup.json()["detail"]["code"] == "PAYMENT_ALREADY_LOGGED"
    fut = await _pay(client, u.headers, acct["id"], month(1))
    assert fut.status_code == 422 and fut.json()["detail"]["code"] == "INVALID_PERIOD"
    bad = await _pay(client, u.headers, acct["id"], "2026-13")
    assert bad.status_code == 422 and bad.json()["detail"]["code"] == "VALIDATION_ERROR"
    pending = await _pay(client, u.headers, acct["id"], month(-1), status="PENDING")
    assert pending.status_code == 422
    missing = await _pay(client, u.headers, str(uuid.uuid4()), month())
    assert missing.status_code == 404
    assert missing.json()["detail"]["code"] == "CREDIT_ACCOUNT_NOT_FOUND"


async def test_idor_accounts_and_payments(client: AsyncClient, make_user: MakeUser) -> None:
    a = await make_user(tier="PLUS")
    b = await make_user(tier="PLUS")
    acct = await _account(client, a.headers)
    r = await client.patch(f"{API}/accounts/{acct['id']}", json={"active": False},
                           headers=b.headers)
    assert r.status_code == 404 and r.json()["detail"]["code"] == "CREDIT_ACCOUNT_NOT_FOUND"
    r = await _pay(client, b.headers, acct["id"], month())
    assert r.status_code == 404
    await _pay(client, a.headers, acct["id"], month())
    b_view = (await client.get(f"{API}/overview", headers=b.headers)).json()
    assert b_view["accounts"] == [] and b_view["recent_payments"] == []
    assert b_view["readiness_tier"] == "NO_FILE"
