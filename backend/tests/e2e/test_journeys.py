"""API-level E2E journeys against a running stack (docs/06 §2), through the same-origin proxy.

    E2E_BASE_URL=http://localhost:8080 pytest -q --noconftest tests/e2e

Skipped when E2E_BASE_URL is unset (normal unit/API test runs). Uses only httpx, so it
exercises the real deployment: Caddy → uvicorn → Postgres + Redis.
"""

import os
import uuid
from datetime import date

import httpx
import pytest

BASE = os.environ.get("E2E_BASE_URL", "").rstrip("/")
ADMIN_EMAIL = os.environ.get("E2E_ADMIN_EMAIL", "admin@example.com")
ADMIN_PASSWORD = os.environ.get("E2E_ADMIN_PASSWORD", "change-me-admin")

pytestmark = pytest.mark.skipif(not BASE, reason="E2E_BASE_URL not set")


class Session:
    """A browser-like client: cookie jar + in-memory bearer token, like the SPA."""

    def __init__(self) -> None:
        self.http = httpx.Client(base_url=f"{BASE}/api/v1", timeout=20)
        self.token: str | None = None

    def _h(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.token}"} if self.token else {}

    def get(self, path: str, **kw) -> httpx.Response:
        return self.http.get(path, headers=self._h(), **kw)

    def post(self, path: str, json=None, **kw) -> httpx.Response:
        return self.http.post(path, json=json, headers=self._h(), **kw)

    def patch(self, path: str, json=None) -> httpx.Response:
        return self.http.patch(path, json=json, headers=self._h())

    def delete(self, path: str) -> httpx.Response:
        return self.http.delete(path, headers=self._h())

    def login(self, email: str, password: str) -> dict:
        r = self.post("/auth/login", {"email": email, "password": password})
        assert r.status_code == 200, r.text
        self.token = r.json()["access_token"]
        return r.json()["user"]


def _email(tag: str) -> str:
    return f"e2e-{tag}-{uuid.uuid4().hex[:8]}@example.com"


def _signup(s: Session, **extra) -> dict:
    r = s.post("/auth/register", {"email": _email("u"), "password": "correct-horse-1",
                                  "name": "Aisha Karimi", **extra})
    assert r.status_code == 201, r.text
    s.token = r.json()["access_token"]
    return r.json()["user"]


def test_health() -> None:
    r = httpx.get(f"{BASE}/api/v1/health", timeout=10)
    assert r.status_code == 200
    assert r.json()["database"] == "ok" and r.json()["redis"] == "ok"


def test_journey_1_signup_onboarding_campus_pass_and_session_restore() -> None:
    s = Session()
    user = _signup(s)
    assert user["tier"] == "FREE"
    r = s.patch("/profile", {"locale": "fa", "newcomer_status": "international_student",
                             "arrival_stage": "week_1", "city": "Toronto",
                             "campus_code": "YORKU-K7QM-P4XD", "onboarding_done": True})
    assert r.status_code == 200, r.text
    assert r.json()["tier"] == "CAMPUS_PASS" and r.json()["locale"] == "fa"

    # Reload: access token gone, refresh cookie restores the session (same-origin cookie, D1).
    s.token = None
    r = s.post("/auth/refresh")
    assert r.status_code == 200, r.text
    s.token = r.json()["access_token"]
    assert s.get("/auth/me").json()["onboarding_done"] is True


def test_journey_2_checklist_persistence() -> None:
    s = Session()
    _signup(s)
    items = {i["slug"]: i for m in s.get("/checklist").json()["milestones"] for i in m["items"]}
    for slug in ("apply-for-sin", "open-chequing-account"):
        assert s.patch(f"/checklist/{items[slug]['id']}", {"completed": True}).status_code == 200
    week1 = next(m for m in s.get("/checklist").json()["milestones"] if m["milestone"] == "WEEK_1")
    assert week1["completed"] == 2 and week1["percent"] > 0


def test_journey_3_lesson_quiz() -> None:
    s = Session()
    _signup(s)
    lesson = s.get("/lessons/credit-scores-101").json()
    assert all("answer" not in q for q in lesson["quiz"])
    r = s.post("/lessons/credit-scores-101/quiz", {"answers": {"q1": "b", "q2": "a", "q3": "c"}})
    assert r.status_code == 200, r.text
    assert r.json()["score"] == 3 and r.json()["completed"] is True


def test_journey_4_credit_builder_and_landlord_report() -> None:
    s = Session()
    _signup(s, campus_code="TMU-9RHT-B3WN")
    acct = s.post("/credit/accounts", {"type": "PHONE_BILL", "provider_name": "Fido",
                                       "monthly_amount_cents": 4500, "billing_day": 15})
    assert acct.status_code == 201, acct.text
    today = date.today()
    this_month = f"{today.year:04d}-{today.month:02d}"
    last_year = f"{today.year - 1:04d}-{today.month:02d}"
    # A month from before the account was added can't be backfilled into a landlord report (#55).
    old = s.post("/credit/payments", {"credit_account_id": acct.json()["id"],
                                      "period_month": last_year, "amount_cents": 4500,
                                      "status": "ON_TIME"})
    assert old.status_code == 422 and old.json()["detail"]["code"] == "INVALID_PERIOD", old.text
    r = s.post("/credit/payments", {"credit_account_id": acct.json()["id"],
                                    "period_month": this_month, "amount_cents": 4500,
                                    "status": "ON_TIME"})
    assert r.status_code == 201, r.text
    overview = s.get("/credit/overview").json()
    assert overview["preview"] is False and overview["on_time_streak_months"] == 1

    report = s.post("/reports/landlord", {"expires_in_days": 30})
    assert report.status_code == 201, report.text
    rid, token = report.json()["id"], report.json()["verify_token"]
    pdf = s.get(f"/reports/landlord/{rid}/pdf")
    assert pdf.status_code == 200 and pdf.headers["content-type"].startswith("application/pdf")
    assert pdf.content[:4] == b"%PDF"

    public = httpx.get(f"{BASE}/api/v1/reports/verify/{token}", timeout=10)  # no auth
    assert public.json()["status"] == "VALID"
    assert s.delete(f"/reports/landlord/{rid}").status_code == 204
    assert httpx.get(f"{BASE}/api/v1/reports/verify/{token}", timeout=10).json()["status"] == (
        "REVOKED")


def test_journey_4b_free_user_sees_preview_and_cannot_write() -> None:
    s = Session()
    _signup(s)
    assert s.get("/credit/overview").json()["preview"] is True
    r = s.post("/credit/accounts", {"type": "PHONE_BILL", "provider_name": "Fido",
                                    "monthly_amount_cents": 4500, "billing_day": 15})
    assert r.status_code == 403 and r.json()["detail"]["code"] == "PLUS_REQUIRED"


def test_journey_5_budget() -> None:
    s = Session()
    _signup(s)
    for body in (
        {"category": "INCOME", "entry_type": "INCOME", "amount_cents": 200000},
        {"category": "RENT", "entry_type": "EXPENSE", "amount_cents": 90000},
        {"category": "PHONE", "entry_type": "EXPENSE", "amount_cents": 4500},
        {"category": "TRANSIT", "entry_type": "EXPENSE", "amount_cents": 15600},
    ):
        assert s.post("/budget", {"month": "2026-11", **body}).status_code == 201
    summary = s.get("/budget", params={"month": "2026-11"}).json()
    assert summary["net_cents"] == 200000 - 90000 - 4500 - 15600


def test_journey_6_referral_shows_on_referrers_page() -> None:
    referrer = Session()
    me = _signup(referrer)
    friend = Session()
    _signup(friend, referral_code=me["referral_code"])
    summary = referrer.get("/referrals").json()
    assert summary["total_referred"] == 1
    assert summary["share_url"].endswith(f"/signup?ref={me['referral_code']}")


def test_journey_7_partner_click_and_admin_kpis() -> None:
    s = Session()
    _signup(s)
    offers = s.get("/partners").json()["offers"]
    assert offers and all(o["sponsored"] for o in offers)
    click = s.post(f"/partners/{offers[0]['id']}/click")
    assert click.status_code == 200 and click.json()["redirect_url"]

    assert s.get("/admin/kpis").status_code == 403
    admin = Session()
    admin.login(ADMIN_EMAIL, ADMIN_PASSWORD)
    kpis = admin.get("/admin/kpis").json()
    assert {k["key"] for k in kpis["kpis"]} == {"signups", "plus_conversion", "day90_retention",
                                                "active_partners"}
    assert sum(p["clicks"] for p in kpis["partner_clicks"]) >= 1


def test_journey_8_privacy_export_and_delete() -> None:
    s = Session()
    user = _signup(s)
    assert s.patch("/privacy/consents", {"analytics_opt_in": True}).json()["analytics_opt_in"]
    export = s.get("/privacy/export")
    assert export.status_code == 200 and export.json()["profile"]["id"] == user["id"]
    deleted = s.delete("/privacy/account")
    assert deleted.status_code == 200
    assert deleted.json() == {"subscription_cancellation": "none"}
    assert s.get("/auth/me").status_code == 401
    assert s.post("/auth/refresh").status_code == 401
