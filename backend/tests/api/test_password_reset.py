import smtplib
import ssl
import time

import pytest
from httpx import AsyncClient

from app.core.config import get_settings
from app.core.errors import AppError
from app.models import User
from app.services import auth_service, email_service
from tests.conftest import TEST_PASSWORD, MakeUser

FORGOT = "/api/v1/auth/password/forgot"
RESET = "/api/v1/auth/password/reset"
NEW_PASSWORD = "brand-new-strong-pass-1"


@pytest.fixture
def outbox(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, str, str]]:
    sent: list[tuple[str, str, str]] = []

    async def fake_send(to: str, subject: str, body: str) -> None:
        sent.append((to, subject, body))

    monkeypatch.setattr(email_service, "send_email", fake_send)
    return sent


def _token(outbox: list[tuple[str, str, str]]) -> str:
    return outbox[-1][2].split("token=")[1].split()[0]


async def test_forgot_answers_the_same_for_known_and_unknown_email(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    await make_user(email="known@example.com")
    known = await client.post(FORGOT, json={"email": "Known@Example.com"})
    unknown = await client.post(FORGOT, json={"email": "nobody@example.com"})
    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert [m[0] for m in outbox] == ["known@example.com"]  # only the real account got mail


async def test_reset_changes_password_once(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    await make_user(email="reset@example.com")
    await client.post(FORGOT, json={"email": "reset@example.com"})
    token = _token(outbox)

    r = await client.post(RESET, json={"token": token, "new_password": NEW_PASSWORD})
    assert r.status_code == 204, r.text
    login = await client.post(
        "/api/v1/auth/login", json={"email": "reset@example.com", "password": NEW_PASSWORD})
    assert login.status_code == 200
    old = await client.post(
        "/api/v1/auth/login", json={"email": "reset@example.com", "password": TEST_PASSWORD})
    assert old.status_code == 401

    again = await client.post(RESET, json={"token": token, "new_password": "another-strong-pass-2"})
    assert again.status_code == 400 and again.json()["detail"]["code"] == "INVALID_RESET_TOKEN"


async def test_unknown_token_is_rejected(client: AsyncClient) -> None:
    r = await client.post(RESET, json={"token": "x" * 43, "new_password": NEW_PASSWORD})
    assert r.status_code == 400 and r.json()["detail"]["code"] == "INVALID_RESET_TOKEN"


async def test_weak_password_keeps_the_token_usable(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    await make_user(email="weak@example.com")
    await client.post(FORGOT, json={"email": "weak@example.com"})
    token = _token(outbox)
    weak = await client.post(RESET, json={"token": token, "new_password": "password123"})
    assert weak.status_code == 422 and weak.json()["detail"]["code"] == "WEAK_PASSWORD"
    ok = await client.post(RESET, json={"token": token, "new_password": NEW_PASSWORD})
    assert ok.status_code == 204


async def test_changing_password_kills_an_outstanding_reset_link(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user(email="stale@example.com")
    await client.post(FORGOT, json={"email": "stale@example.com"})
    token = _token(outbox)
    changed = await client.post(
        "/api/v1/auth/change-password", headers=u.headers,
        json={"current_password": TEST_PASSWORD, "new_password": NEW_PASSWORD})
    assert changed.status_code == 204
    r = await client.post(RESET, json={"token": token, "new_password": "another-strong-pass-2"})
    assert r.status_code == 400


async def test_only_one_of_two_concurrent_resets_wins(
    client: AsyncClient, make_user: MakeUser, session_factory,
) -> None:
    """Both requests validate against the same password before either one writes: the second
    session already holds the user row, as it would when the first commits in between."""
    u = await make_user(email="race@example.com")
    async with session_factory() as winner, session_factory() as loser:
        started = await auth_service.start_password_reset(winner, "race@example.com")
        assert started is not None
        stale = await loser.get(User, u.user.id)  # keep the reference: sessions hold rows weakly
        assert stale is not None

        await auth_service.reset_password(winner, started[1], NEW_PASSWORD)
        with pytest.raises(AppError) as exc:
            await auth_service.reset_password(loser, started[1], "attacker-strong-pass-2")
        assert exc.value.detail["code"] == "INVALID_RESET_TOKEN"

    login = await client.post(
        "/api/v1/auth/login", json={"email": "race@example.com", "password": NEW_PASSWORD})
    assert login.status_code == 200


async def test_change_password_cannot_overwrite_a_concurrent_reset(
    client: AsyncClient, make_user: MakeUser, session_factory,
) -> None:
    u = await make_user(email="race2@example.com")
    async with session_factory() as owner, session_factory() as intruder:
        started = await auth_service.start_password_reset(owner, "race2@example.com")
        assert started is not None
        stale = await intruder.get(User, u.user.id)

        await auth_service.reset_password(owner, started[1], NEW_PASSWORD)
        with pytest.raises(AppError) as exc:
            await auth_service.change_password(
                intruder, stale, TEST_PASSWORD, "attacker-strong-pass-2")
        assert exc.value.detail["code"] == "INVALID_CREDENTIALS"

    login = await client.post(
        "/api/v1/auth/login", json={"email": "race2@example.com", "password": NEW_PASSWORD})
    assert login.status_code == 200


async def test_reset_signs_out_existing_sessions_but_not_later_ones(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    old_access = (await make_user(email="signout@example.com")).headers
    creds = {"email": "signout@example.com", "password": TEST_PASSWORD}
    old_session = (await client.post("/api/v1/auth/login", json=creds)).cookies["landed_refresh"]

    await client.post(FORGOT, json={"email": "signout@example.com"})
    await client.post(RESET, json={"token": _token(outbox), "new_password": NEW_PASSWORD})

    client.cookies.clear()
    client.cookies.set("landed_refresh", old_session, path="/api/v1/auth")
    denied = await client.post("/api/v1/auth/refresh")
    assert denied.status_code == 401
    assert (await client.get("/api/v1/auth/me", headers=old_access)).status_code == 401

    fresh = await client.post(
        "/api/v1/auth/login", json={**creds, "password": NEW_PASSWORD})
    new_access = {"Authorization": f"Bearer {fresh.json()['access_token']}"}
    assert (await client.get("/api/v1/auth/me", headers=new_access)).status_code == 200
    client.cookies.clear()
    client.cookies.set("landed_refresh", fresh.cookies["landed_refresh"], path="/api/v1/auth")
    assert (await client.post("/api/v1/auth/refresh")).status_code == 200


async def test_forgot_is_rate_limited_for_one_client(client: AsyncClient, outbox: list) -> None:
    codes = [
        (await client.post(FORGOT, json={"email": "spam@example.com"})).status_code
        for _ in range(12)
    ]
    assert codes[:10] == [202] * 10 and codes[-1] == 429


def test_reset_email_is_translated_and_carries_the_link() -> None:
    for locale in ("en", "fr", "es", "zh", "hi", "fa"):
        subject, body = email_service.render_password_reset(locale, "https://x.test/r?token=abc")
        assert subject and "https://x.test/r?token=abc" in body and "{minutes}" not in body
    assert email_service.render_password_reset("xx", "l")[0] == "Reset your Landed password"


async def test_mail_cap_per_address_is_silent(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    """Past the cap the answer is unchanged (202) but no more mail goes out, so nobody can
    use the cap to block the owner of the address."""
    await make_user(email="victim@example.com")
    codes = [
        (await client.post(FORGOT, json={"email": "victim@example.com"})).status_code
        for _ in range(7)
    ]
    assert codes == [202] * 7
    assert len(outbox) == 5


async def test_mail_cap_never_outlives_the_links_it_counted(
    client: AsyncClient, make_user: MakeUser, outbox: list, monkeypatch: pytest.MonkeyPatch,
) -> None:
    await make_user(email="patient@example.com")
    for _ in range(6):
        await client.post(FORGOT, json={"email": "patient@example.com"})
    assert len(outbox) == 5
    later = time.monotonic() + get_settings().password_reset_ttl_minutes * 60 + 1
    monkeypatch.setattr("app.core.store.time.monotonic", lambda: later)
    dead = await client.post(RESET, json={"token": _token(outbox), "new_password": NEW_PASSWORD})
    assert dead.status_code == 400  # links expire
    await client.post(FORGOT, json={"email": "patient@example.com"})
    assert len(outbox) == 6


async def test_smtp_verifies_the_relay_certificate(monkeypatch: pytest.MonkeyPatch) -> None:
    contexts: list[ssl.SSLContext] = []

    class FakeSMTP:
        def __init__(self, *_: object, **__: object) -> None: ...
        def __enter__(self) -> "FakeSMTP":
            return self
        def __exit__(self, *_: object) -> None: ...
        def starttls(self, *, context: ssl.SSLContext) -> None:
            contexts.append(context)
        def send_message(self, _: object) -> None: ...

    monkeypatch.setattr(smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(get_settings(), "email_backend", "smtp")
    await email_service.send_email("a@example.com", "s", "b")
    assert contexts[0].verify_mode == ssl.CERT_REQUIRED and contexts[0].check_hostname
