from datetime import timedelta

import jwt
import pytest
from httpx import AsyncClient

from app.core.config import get_settings
from app.core.security import decode_token
from app.core.store import get_store
from app.services import auth_service
from tests.conftest import TEST_PASSWORD, MakeUser

COOKIE = "landed_refresh"


async def _register(client: AsyncClient, **overrides):
    body = {"email": "Aisha@YorkU.ca", "password": "correct-horse-1", "name": "Aisha"}
    return await client.post("/api/v1/auth/register", json={**body, **overrides})


async def test_register_returns_token_user_and_refresh_cookie(client: AsyncClient) -> None:
    r = await _register(client)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["token_type"] == "bearer" and body["expires_in"] == 15 * 60
    user = body["user"]
    assert user["email"] == "aisha@yorku.ca"  # normalized
    assert user["tier"] == "FREE" and user["plan"]["is_plus"] is False
    assert user["role"] == "USER" and len(user["referral_code"]) == 8
    cookie = r.headers["set-cookie"]
    assert f"{COOKIE}=" in cookie
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie and "Path=/api/v1/auth" in cookie


async def test_register_requires_a_name(client: AsyncClient) -> None:
    r = await client.post("/api/v1/auth/register",
                          json={"email": "noname@example.com", "password": "correct-horse-1"})
    assert r.status_code == 422 and r.json()["detail"]["code"] == "VALIDATION_ERROR"
    blank = await client.post("/api/v1/auth/register", json={
        "email": "blank@example.com", "password": "correct-horse-1", "name": ""})
    assert blank.status_code == 422


@pytest.mark.parametrize("password", [
    "12345678", "password", "Password1!", "p@ssw0rd", "qwertyuiop", "aaaaaaaa", "iloveyou2024",
    "aisha2024",  # the user's own name or email
])
async def test_register_refuses_weak_passwords_and_creates_nothing(
    client: AsyncClient, password: str
) -> None:
    """#62: the account holds financial records and landlord reports."""
    r = await _register(client, password=password)
    assert r.status_code == 422, r.text
    assert r.json()["detail"]["code"] == "WEAK_PASSWORD"
    assert (await _register(client)).status_code == 201  # nothing was created


async def test_register_duplicate_email_is_409_email_taken(client: AsyncClient) -> None:
    await _register(client)
    r = await _register(client, email="aisha@yorku.ca")
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "EMAIL_TAKEN"


async def test_register_with_campus_code_grants_campus_pass(client: AsyncClient, seeded) -> None:
    r = await _register(client, campus_code=" yorku-k7qm-p4xd ")
    assert r.status_code == 201, r.text
    plan = r.json()["user"]["plan"]
    assert plan["tier"] == "CAMPUS_PASS" and plan["is_plus"] and plan["status"] == "TRIALING"


async def test_register_with_bad_code_creates_nothing(client: AsyncClient, seeded) -> None:
    r = await _register(client, campus_code="NOPE2026")
    assert r.status_code == 404 and r.json()["detail"]["code"] == "CAMPUS_CODE_INVALID"
    r = await _register(client)  # same email now succeeds: first attempt rolled back
    assert r.status_code == 201


async def test_register_with_referral_code_links_referrer(
    client: AsyncClient, make_user: MakeUser
) -> None:
    referrer = await make_user()
    r = await _register(client, referral_code=referrer.user.referral_code.lower())
    assert r.status_code == 201, r.text
    r = await _register(client, email="x@example.com", referral_code="ZZZZZZZZ")
    assert r.json()["detail"]["code"] == "REFERRAL_CODE_INVALID"


async def test_login_success_and_wrong_password(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(email="login@example.com")
    ok = await client.post("/api/v1/auth/login",
                           json={"email": "LOGIN@example.com", "password": TEST_PASSWORD})
    assert ok.status_code == 200
    assert ok.json()["user"]["id"] == str(u.user.id)
    bad = await client.post("/api/v1/auth/login",
                            json={"email": "login@example.com", "password": "wrong"})
    assert bad.status_code == 401 and bad.json()["detail"]["code"] == "INVALID_CREDENTIALS"
    unknown = await client.post("/api/v1/auth/login",
                                json={"email": "ghost@example.com", "password": "x"})
    assert unknown.json()["detail"]["code"] == "INVALID_CREDENTIALS"


async def test_me_requires_valid_bearer(client: AsyncClient, make_user: MakeUser) -> None:
    assert (await client.get("/api/v1/auth/me")).status_code == 401
    bad = await client.get("/api/v1/auth/me", headers={"Authorization": "Bearer nope"})
    assert bad.status_code == 401 and bad.json()["detail"]["code"] == "INVALID_TOKEN"
    u = await make_user(tier="PLUS")
    r = await client.get("/api/v1/auth/me", headers=u.headers)
    assert r.status_code == 200
    assert r.json()["tier"] == "PLUS"


async def test_expired_access_token_is_401_token_expired(
    client: AsyncClient, make_user: MakeUser
) -> None:
    u = await make_user()
    from app.db.base import utcnow
    token = jwt.encode(
        {"sub": str(u.user.id), "type": "access", "jti": "x", "pwf": "x",
         "exp": utcnow() - timedelta(1)},
        get_settings().jwt_secret, algorithm="HS256",
    )
    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.json()["detail"]["code"] == "TOKEN_EXPIRED"


async def test_refresh_token_cannot_be_used_as_access(client: AsyncClient) -> None:
    r = await _register(client)
    refresh = r.cookies[COOKIE]
    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {refresh}"})
    assert me.status_code == 401


def _with_cookie(token: str) -> dict[str, str]:
    """Send one specific refresh cookie, independent of the client's cookie jar."""
    return {"Cookie": f"{COOKIE}={token}"}


async def _refresh(client: AsyncClient, token: str):
    client.cookies.clear()
    return await client.post("/api/v1/auth/refresh", headers=_with_cookie(token))


async def test_refresh_rotates_and_old_cookie_is_rejected_after_grace(
    client: AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(get_settings(), "refresh_reuse_grace_seconds", 0)  # strict rotation
    old = (await _register(client)).cookies[COOKIE]
    r1 = await _refresh(client, old)
    assert r1.status_code == 200
    assert r1.json()["user"]["email"] == "aisha@yorku.ca"
    new = r1.cookies[COOKIE]
    assert new != old
    replay = await _refresh(client, old)
    assert replay.status_code == 401
    assert replay.json()["detail"]["code"] == "INVALID_REFRESH_TOKEN"
    assert (await _refresh(client, new)).status_code == 200  # the successor still works


async def test_second_refresh_with_the_same_cookie_succeeds(client: AsyncClient) -> None:
    """Issue #29: two tabs (or React StrictMode) refresh with the same cookie. The second
    request reaches the API after the first already rotated it; that must not log the user out."""
    old = (await _register(client)).cookies[COOKIE]
    first = await _refresh(client, old)
    second = await _refresh(client, old)  # sent before the browser stored the rotated cookie
    assert first.status_code == 200 and second.status_code == 200, second.text
    assert second.json()["access_token"] and second.cookies[COOKIE] not in (old, "")
    # Whichever cookie the browser kept, the session continues.
    assert (await _refresh(client, first.cookies[COOKIE])).status_code == 200
    assert (await _refresh(client, second.cookies[COOKIE])).status_code == 200


async def test_grace_reuse_is_refused_once_the_successor_is_logged_out(client: AsyncClient) -> None:
    old = (await _register(client)).cookies[COOKIE]
    new = (await _refresh(client, old)).cookies[COOKIE]
    client.cookies.clear()
    out = await client.post("/api/v1/auth/logout", headers=_with_cookie(new))
    assert out.status_code == 204
    replay = await _refresh(client, old)  # still inside the grace window
    assert replay.status_code == 401
    assert replay.json()["detail"]["code"] == "INVALID_REFRESH_TOKEN"


async def test_grace_window_is_not_extended_by_reuse(client: AsyncClient) -> None:
    old = (await _register(client)).cookies[COOKIE]
    await _refresh(client, old)  # first rotation starts the grace window
    store = get_store()
    key = auth_service._grace_key(decode_token(old, "refresh").jti)
    successor = await store.get_value(key)
    assert successor is not None
    assert (await _refresh(client, old)).status_code == 200  # reuse inside the window
    assert await store.get_value(key) == successor  # reuse didn't re-link or restart the window
    await store.set_value(key, successor, 0)  # simulate the window running out
    assert (await _refresh(client, old)).status_code == 401


async def test_refresh_without_cookie_is_401(client: AsyncClient) -> None:
    r = await client.post("/api/v1/auth/refresh")
    assert r.status_code == 401


async def test_logout_revokes_refresh_and_clears_cookie(client: AsyncClient) -> None:
    r = await _register(client)
    token = r.cookies[COOKIE]
    client.cookies.set(COOKIE, token)
    out = await client.post("/api/v1/auth/logout")
    assert out.status_code == 204
    assert f'{COOKIE}=""' in out.headers["set-cookie"] or "Max-Age=0" in out.headers["set-cookie"]
    client.cookies.clear()
    client.cookies.set(COOKIE, token)
    r2 = await client.post("/api/v1/auth/refresh")
    assert r2.status_code == 401


async def test_logout_without_session_is_still_204(client: AsyncClient) -> None:
    assert (await client.post("/api/v1/auth/logout")).status_code == 204


async def _login(client: AsyncClient, email: str) -> int:
    return (await client.post(
        "/api/v1/auth/login", json={"email": email, "password": "whatever"}
    )).status_code


async def test_login_is_rate_limited(client: AsyncClient) -> None:
    limit = get_settings().rate_limit_auth_per_minute
    codes = [await _login(client, "rl@example.com") for _ in range(limit + 1)]
    assert codes[:limit] == [401] * limit
    assert codes[-1] == 429
    r = await client.post(
        "/api/v1/auth/login", json={"email": "rl@example.com", "password": "whatever"}
    )
    assert r.json()["detail"]["code"] == "RATE_LIMITED" and "retry-after" in r.headers
    assert "seconds" in r.json()["detail"]["message"]


async def test_login_limit_is_per_account_on_a_shared_ip(
    client: AsyncClient, monkeypatch
) -> None:
    """A campus NAT shares one IP. Guessing one password must not lock the person next to them."""
    monkeypatch.setattr(get_settings(), "rate_limit_auth_per_minute", 2)
    monkeypatch.setattr(get_settings(), "rate_limit_auth_ip_per_minute", 100)
    assert [await _login(client, "Aisha@Example.com") for _ in range(2)] == [401, 401]
    # Same mailbox, different spelling: still the same account.
    limited = await client.post(
        "/api/v1/auth/login", json={"email": "aisha@example.com", "password": "whatever"}
    )
    assert limited.status_code == 429
    assert limited.headers["retry-after"].isdigit()
    assert await _login(client, "neighbour@example.com") == 401


async def test_login_ip_ceiling_stops_a_flood_of_accounts(
    client: AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_auth_per_minute", 10)
    monkeypatch.setattr(get_settings(), "rate_limit_auth_ip_per_minute", 3)
    codes = [await _login(client, f"u{i}@example.com") for i in range(4)]
    assert codes == [401, 401, 401, 429]


async def test_register_budget_is_separate_from_login(
    client: AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_register_per_minute", 2)
    assert (await _register(client, email="one@example.com")).status_code == 201
    assert (await _register(client, email="two@example.com")).status_code == 201
    blocked = await _register(client, email="three@example.com")
    assert blocked.status_code == 429
    assert blocked.json()["detail"]["code"] == "RATE_LIMITED"
    # Signing up used the register bucket only. A login from the same IP still answers.
    assert await _login(client, "fresh@example.com") == 401


async def test_register_with_a_campus_code_uses_the_campus_pass_budget(
    client: AsyncClient, monkeypatch
) -> None:
    """A bad code on sign-up is a guess. It must not get the looser register bucket."""
    monkeypatch.setattr(get_settings(), "rate_limit_campus_pass_per_hour", 2)
    monkeypatch.setattr(get_settings(), "rate_limit_campus_pass_ip_per_hour", 100)
    monkeypatch.setattr(get_settings(), "rate_limit_register_per_minute", 100)

    async def guess(i: int):
        return await _register(client, email=f"guess{i}@example.com", campus_code="NOPE2026")

    first, second = await guess(1), await guess(2)
    assert first.status_code == 404
    assert first.json()["detail"]["code"] == "CAMPUS_CODE_INVALID"
    assert second.status_code == 404
    blocked = await guess(3)
    assert blocked.status_code == 429
    assert blocked.json()["detail"]["code"] == "RATE_LIMITED"
    # No code: this is a sign-up, not a guess, so the campus-pass budget does not apply.
    assert (await _register(client, email="plain@example.com")).status_code == 201


async def test_refresh_limit_is_per_browser_not_per_network(
    client: AsyncClient, monkeypatch
) -> None:
    """Each browser has its own cookie, so a shared Wi-Fi does not share this bucket."""
    monkeypatch.setattr(get_settings(), "rate_limit_refresh_per_minute", 2)
    monkeypatch.setattr(get_settings(), "rate_limit_refresh_ip_per_minute", 100)
    name = get_settings().refresh_cookie_name

    async def refresh(cookie: str) -> int:
        client.cookies.set(name, cookie)
        return (await client.post("/api/v1/auth/refresh")).status_code

    assert [await refresh("browser-a") for _ in range(2)] == [401, 401]
    assert await refresh("browser-a") == 429
    assert await refresh("browser-b") == 401


async def test_refresh_ip_ceiling_covers_a_room_opening_the_app(
    client: AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_refresh_ip_per_minute", 3)
    codes = [(await client.post("/api/v1/auth/refresh")).status_code for _ in range(4)]
    assert codes == [401, 401, 401, 429]


async def test_admin_role_in_me(client: AsyncClient, make_user: MakeUser) -> None:
    admin = await make_user(role="ADMIN")
    assert (await client.get("/api/v1/auth/me", headers=admin.headers)).json()["role"] == "ADMIN"


async def test_change_password_success(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(email="changepass@example.com")
    r = await client.post(
        "/api/v1/auth/change-password",
        json={
            "current_password": TEST_PASSWORD,
            "new_password": "new-strong-pass-1",
        },
        headers=u.headers,
    )
    assert r.status_code == 204, r.text
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "changepass@example.com", "password": "new-strong-pass-1"},
    )
    assert login.status_code == 200


async def test_change_password_keeps_this_browser_and_signs_out_the_others(
    client: AsyncClient, make_user: MakeUser,
) -> None:
    await make_user(email="devices@example.com")
    creds = {"email": "devices@example.com", "password": TEST_PASSWORD}
    other = (await client.post("/api/v1/auth/login", json=creds)).cookies["landed_refresh"]
    client.cookies.clear()
    here = (await client.post("/api/v1/auth/login", json=creds)).json()["access_token"]
    headers = {"Authorization": f"Bearer {here}"}
    changed = await client.post(
        "/api/v1/auth/change-password", headers=headers,
        json={"current_password": TEST_PASSWORD, "new_password": "new-strong-pass-1"})
    assert changed.status_code == 204
    assert (await client.get("/api/v1/auth/me", headers=headers)).status_code == 401

    refreshed = await client.post("/api/v1/auth/refresh")  # the cookie set by change-password
    assert refreshed.status_code == 200
    fresh = {"Authorization": f"Bearer {refreshed.json()['access_token']}"}
    assert (await client.get("/api/v1/auth/me", headers=fresh)).status_code == 200

    client.cookies.clear()
    client.cookies.set("landed_refresh", other, path="/api/v1/auth")
    assert (await client.post("/api/v1/auth/refresh")).status_code == 401


async def test_change_password_wrong_current(
    client: AsyncClient, make_user: MakeUser,
) -> None:
    u = await make_user(email="wrongcurrent@example.com")
    r = await client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "wrong", "new_password": "new-strong-pass-2"},
        headers=u.headers,
    )
    assert r.status_code == 401
    assert r.json()["detail"]["code"] == "INVALID_CREDENTIALS"


async def test_change_password_weak_new(client: AsyncClient, make_user: MakeUser) -> None:
    u = await make_user(email="weaknew@example.com")
    r = await client.post(
        "/api/v1/auth/change-password",
        json={"current_password": TEST_PASSWORD, "new_password": "password"},
        headers=u.headers,
    )
    assert r.status_code == 422
    assert r.json()["detail"]["code"] == "WEAK_PASSWORD"
