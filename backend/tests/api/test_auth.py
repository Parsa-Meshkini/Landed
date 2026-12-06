from datetime import timedelta

import jwt
from httpx import AsyncClient

from app.core.config import get_settings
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


async def test_register_without_name(client: AsyncClient) -> None:
    r = await client.post("/api/v1/auth/register",
                          json={"email": "noname@example.com", "password": "correct-horse-1"})
    assert r.status_code == 201, r.text
    assert r.json()["user"]["name"] == ""
    blank = await client.post("/api/v1/auth/register", json={
        "email": "blank@example.com", "password": "correct-horse-1", "name": "   "})
    assert blank.status_code == 201 and blank.json()["user"]["name"] == ""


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
        {"sub": str(u.user.id), "type": "access", "jti": "x", "exp": utcnow() - timedelta(1)},
        get_settings().jwt_secret, algorithm="HS256",
    )
    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.json()["detail"]["code"] == "TOKEN_EXPIRED"


async def test_refresh_token_cannot_be_used_as_access(client: AsyncClient) -> None:
    r = await _register(client)
    refresh = r.cookies[COOKIE]
    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {refresh}"})
    assert me.status_code == 401


async def test_refresh_rotates_and_old_cookie_is_rejected(client: AsyncClient) -> None:
    r = await _register(client)
    old = r.cookies[COOKIE]
    client.cookies.clear()
    client.cookies.set(COOKIE, old)
    r1 = await client.post("/api/v1/auth/refresh")
    assert r1.status_code == 200
    assert r1.json()["user"]["email"] == "aisha@yorku.ca"
    new = r1.cookies[COOKIE]
    assert new != old
    client.cookies.clear()
    client.cookies.set(COOKIE, old)
    replay = await client.post("/api/v1/auth/refresh")
    assert replay.status_code == 401
    assert replay.json()["detail"]["code"] == "INVALID_REFRESH_TOKEN"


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


async def test_login_is_rate_limited(client: AsyncClient) -> None:
    limit = get_settings().rate_limit_auth_per_minute
    body = {"email": "rl@example.com", "password": "whatever"}
    codes = [(await client.post("/api/v1/auth/login", json=body)).status_code
             for _ in range(limit + 1)]
    assert codes[:limit] == [401] * limit
    assert codes[-1] == 429
    r = await client.post("/api/v1/auth/login", json=body)
    assert r.json()["detail"]["code"] == "RATE_LIMITED" and "retry-after" in r.headers


async def test_admin_role_in_me(client: AsyncClient, make_user: MakeUser) -> None:
    admin = await make_user(role="ADMIN")
    assert (await client.get("/api/v1/auth/me", headers=admin.headers)).json()["role"] == "ADMIN"
