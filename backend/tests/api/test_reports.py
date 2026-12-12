import re
import uuid
from datetime import datetime, timedelta

from httpx import AsyncClient
from sqlalchemy import select

from app.core.config import get_settings
from app.db.base import utcnow
from app.models import LandlordReport, Subscription
from app.services.credit_engine import month_str, today_month
from tests.conftest import BackdateAccount, MakeUser

CREDIT = "/api/v1/credit"
REPORTS = "/api/v1/reports"
FIDO = {"type": "PHONE_BILL", "provider_name": "Fido", "monthly_amount_cents": 4500,
        "billing_day": 15}


def month(offset: int = 0) -> str:
    return month_str(today_month(utcnow().date()) + offset)


async def _fido_with_payments(client: AsyncClient, headers: dict, backdate: BackdateAccount,
                              n: int = 3) -> dict:
    acct = (await client.post(f"{CREDIT}/accounts", json=FIDO, headers=headers)).json()
    await backdate(acct["id"], n)
    for offset in range(-(n - 1), 1):
        r = await client.post(f"{CREDIT}/payments", headers=headers, json={
            "credit_account_id": acct["id"], "period_month": month(offset),
            "amount_cents": 4500, "status": "ON_TIME"})
        assert r.status_code == 201, r.text
    return acct


async def _report(client: AsyncClient, headers: dict, days: int = 30) -> dict:
    r = await client.post(f"{REPORTS}/landlord", json={"expires_in_days": days}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


async def test_e2e_journey_fido_report_verify_revoke(
    client: AsyncClient, make_user: MakeUser, backdate_account: BackdateAccount
) -> None:
    u = await make_user(tier="PLUS", name="Aisha Rahimi")
    await _fido_with_payments(client, u.headers, backdate_account, 3)
    overview = (await client.get(f"{CREDIT}/overview", headers=u.headers)).json()
    assert overview["on_time_streak_months"] == 3

    rep = await _report(client, u.headers, 7)
    snap = rep["snapshot"]
    assert rep["status"] == "ACTIVE" and rep["revoked_at"] is None
    assert re.fullmatch(r"LND-[A-Z2-9]{4}-[A-Z2-9]{4}", snap["verification_id"])
    assert snap["full_name"] == "Aisha Rahimi" and snap["readiness_tier"] == "BUILDING"
    assert snap["months_on_time"] == 3 and snap["total_payments"] == 3
    assert snap["on_time_rate"] == 1.0 and snap["on_time_streak_months"] == 3
    assert snap["accounts"] == [{"type": "PHONE_BILL", "provider_name": "Fido",
                                 "months_reported": 3, "months_on_time": 3}]
    assert rep["verify_url"] == f"{get_settings().frontend_url}/verify/{rep['verify_token']}"
    assert len(rep["verify_token"]) >= 40

    pdf = await client.get(f"{REPORTS}/landlord/{rep['id']}/pdf", headers=u.headers)
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF")
    assert pdf.headers["content-disposition"] == (
        f'attachment; filename="landed-landlord-report-{snap["verification_id"]}.pdf"')

    v = await client.get(f"{REPORTS}/verify/{rep['verify_token']}")  # no auth
    assert v.status_code == 200 and v.headers["cache-control"] == "no-store"
    body = v.json()
    assert body["status"] == "VALID" and body["snapshot"] == snap
    assert body["verification_id"] == snap["verification_id"]

    d = await client.delete(f"{REPORTS}/landlord/{rep['id']}", headers=u.headers)
    assert d.status_code == 204
    again = await client.delete(f"{REPORTS}/landlord/{rep['id']}", headers=u.headers)
    assert again.status_code == 204  # idempotent

    v2 = (await client.get(f"{REPORTS}/verify/{rep['verify_token']}")).json()
    assert v2["status"] == "REVOKED" and v2["snapshot"] is None
    listed = (await client.get(f"{REPORTS}/landlord", headers=u.headers)).json()["reports"]
    assert listed[0]["status"] == "REVOKED" and listed[0]["revoked_at"] is not None


async def test_snapshot_is_frozen(
    client: AsyncClient, make_user: MakeUser, backdate_account: BackdateAccount
) -> None:
    u = await make_user(tier="PLUS")
    acct = await _fido_with_payments(client, u.headers, backdate_account, 2)
    rep = await _report(client, u.headers)
    await client.post(f"{CREDIT}/payments", headers=u.headers, json={
        "credit_account_id": acct["id"], "period_month": month(-2), "amount_cents": 4500})
    v = (await client.get(f"{REPORTS}/verify/{rep['verify_token']}")).json()
    assert v["snapshot"]["total_payments"] == 2
    assert v["snapshot"]["readiness_tier"] == "THIN_FILE"


async def test_expired_report_verify(client: AsyncClient, make_user: MakeUser, db) -> None:
    u = await make_user(tier="PLUS")
    rep = await _report(client, u.headers, 7)
    row = await db.get(LandlordReport, uuid.UUID(rep["id"]))
    row.expires_at = utcnow() - timedelta(minutes=1)
    await db.commit()
    v = await client.get(f"{REPORTS}/verify/{rep['verify_token']}")
    assert v.status_code == 200
    assert v.json()["status"] == "EXPIRED" and v.json()["snapshot"] is None
    listed = (await client.get(f"{REPORTS}/landlord", headers=u.headers)).json()["reports"]
    assert listed[0]["status"] == "EXPIRED"


async def test_expiry_window(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(tier="PLUS")
    for days in (7, 30):
        rep = await _report(client, u.headers, days)
        created = datetime.fromisoformat(rep["created_at"])
        expires = datetime.fromisoformat(rep["expires_at"])
        assert abs((expires - created) - timedelta(days=days)) < timedelta(seconds=5)
    r = await client.post(f"{REPORTS}/landlord", json={"expires_in_days": 14}, headers=u.headers)
    assert r.status_code == 422 and r.json()["detail"]["code"] == "VALIDATION_ERROR"


async def test_unknown_token_404(client: AsyncClient) -> None:
    r = await client.get(f"{REPORTS}/verify/does-not-exist")
    assert r.status_code == 404 and r.json()["detail"]["code"] == "REPORT_NOT_FOUND"
    assert r.headers["cache-control"] == "no-store"
    r = await client.get(f"{REPORTS}/verify/{'x' * 65}")
    assert r.status_code == 422


async def test_list_newest_first_and_scoped(client: AsyncClient, make_user: MakeUser) -> None:
    a = await make_user(tier="PLUS")
    b = await make_user(tier="PLUS")
    first = await _report(client, a.headers)
    second = await _report(client, a.headers)
    await _report(client, b.headers)
    ids = [r["id"] for r in
           (await client.get(f"{REPORTS}/landlord", headers=a.headers)).json()["reports"]]
    assert ids == [second["id"], first["id"]]


async def test_auth_and_plus_gating(client: AsyncClient, make_user: MakeUser) -> None:
    rid = uuid.uuid4()
    assert (await client.get(f"{REPORTS}/landlord")).status_code == 401
    assert (await client.post(f"{REPORTS}/landlord", json={})).status_code == 401
    assert (await client.get(f"{REPORTS}/landlord/{rid}/pdf")).status_code == 401
    assert (await client.delete(f"{REPORTS}/landlord/{rid}")).status_code == 401

    free = await make_user()
    for r in (
        await client.post(f"{REPORTS}/landlord", json={}, headers=free.headers),
        await client.get(f"{REPORTS}/landlord/{rid}/pdf", headers=free.headers),
    ):
        assert r.status_code == 403 and r.json()["detail"]["code"] == "PLUS_REQUIRED"
    # Listing/revoking own links works on every plan (privacy: always able to revoke).
    listed = await client.get(f"{REPORTS}/landlord", headers=free.headers)
    assert listed.status_code == 200 and listed.json()["reports"] == []
    gone = await client.delete(f"{REPORTS}/landlord/{rid}", headers=free.headers)
    assert gone.status_code == 404


async def test_lapsed_plus_can_list_and_revoke_but_not_create(
    client: AsyncClient, make_user: MakeUser, db
) -> None:
    u = await make_user(tier="PLUS")
    rep = await _report(client, u.headers)
    sub = await db.scalar(select(Subscription).where(Subscription.user_id == u.user.id))
    sub.current_period_end = utcnow() - timedelta(days=1)
    await db.commit()
    v = (await client.get(f"{REPORTS}/verify/{rep['verify_token']}")).json()
    assert v["status"] == "VALID"
    r = await client.get(f"{REPORTS}/landlord", headers=u.headers)
    assert r.status_code == 200 and len(r.json()["reports"]) == 1
    create = await client.post(f"{REPORTS}/landlord", json={"expires_in_days": 7},
                               headers=u.headers)
    assert create.status_code == 403
    assert (await client.delete(f"{REPORTS}/landlord/{rep['id']}", headers=u.headers)
            ).status_code == 204
    v = (await client.get(f"{REPORTS}/verify/{rep['verify_token']}")).json()
    assert v["status"] == "REVOKED"


async def test_idor_reports(client: AsyncClient, make_user: MakeUser) -> None:
    a = await make_user(tier="PLUS")
    b = await make_user(tier="PLUS")
    rep = await _report(client, a.headers)
    pdf = await client.get(f"{REPORTS}/landlord/{rep['id']}/pdf", headers=b.headers)
    assert pdf.status_code == 404 and pdf.json()["detail"]["code"] == "REPORT_NOT_FOUND"
    d = await client.delete(f"{REPORTS}/landlord/{rep['id']}", headers=b.headers)
    assert d.status_code == 404 and d.json()["detail"]["code"] == "REPORT_NOT_FOUND"
    assert (await client.get(f"{REPORTS}/landlord", headers=b.headers)).json()["reports"] == []
    v = (await client.get(f"{REPORTS}/verify/{rep['verify_token']}")).json()
    assert v["status"] == "VALID"  # B's revoke attempt had no effect
    missing = await client.get(f"{REPORTS}/landlord/{uuid.uuid4()}/pdf", headers=a.headers)
    assert missing.status_code == 404


async def test_empty_history_report_pdf(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(tier="CAMPUS_PASS", name="Zhang <Wei> & Co")
    rep = await _report(client, u.headers)
    assert rep["snapshot"]["readiness_tier"] == "NO_FILE" and rep["snapshot"]["accounts"] == []
    pdf = await client.get(f"{REPORTS}/landlord/{rep['id']}/pdf", headers=u.headers)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
