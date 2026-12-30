import pytest
from httpx import AsyncClient

from app.services import email_service
from tests.conftest import TEST_PASSWORD, MakeUser

CHANGE = "/api/v1/auth/change-email"
CONFIRM = "/api/v1/auth/email/confirm"
LOGIN = "/api/v1/auth/login"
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


def _body(new_email: str, password: str = TEST_PASSWORD) -> dict[str, str]:
    return {"current_password": password, "new_email": new_email}


async def test_email_changes_only_after_the_new_address_confirms(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user(email="old@example.com")
    r = await client.post(CHANGE, headers=u.headers, json=_body("New@Example.com"))
    assert r.status_code == 202, r.text
    assert outbox[-1][0] == "new@example.com"
    me = await client.get("/api/v1/auth/me", headers=u.headers)
    assert me.json()["email"] == "old@example.com"

    token = _token(outbox)
    assert (await client.post(CONFIRM, json={"token": token})).status_code == 204
    assert outbox[-1][:2] == ("old@example.com", "Your Landed email was changed")
    creds = {"password": TEST_PASSWORD}
    assert (await client.post(LOGIN, json={"email": "new@example.com", **creds})).status_code == 200
    assert (await client.post(LOGIN, json={"email": "old@example.com", **creds})).status_code == 401

    again = await client.post(CONFIRM, json={"token": token})
    assert again.status_code == 400 and again.json()["detail"]["code"] == "INVALID_EMAIL_TOKEN"


async def test_used_link_stays_dead_after_changing_the_email_back(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user(email="a@example.com")
    await client.post(CHANGE, headers=u.headers, json=_body("b@example.com"))
    first = _token(outbox)
    assert (await client.post(CONFIRM, json={"token": first})).status_code == 204
    await client.post(CHANGE, headers=u.headers, json=_body("a@example.com"))
    assert (await client.post(CONFIRM, json={"token": _token(outbox)})).status_code == 204
    assert (await client.post(CONFIRM, json={"token": first})).status_code == 400


async def test_unused_links_stay_dead_after_changing_the_email_back(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user(email="a@example.com")
    await client.post("/api/v1/auth/password/forgot", json={"email": "a@example.com"})
    unused_reset = _token(outbox)
    await client.post(CHANGE, headers=u.headers, json=_body("unused@example.com"))
    unused_confirm = _token(outbox)
    for address in ("b@example.com", "a@example.com"):
        await client.post(CHANGE, headers=u.headers, json=_body(address))
        assert (await client.post(CONFIRM, json={"token": _token(outbox)})).status_code == 204

    reset = await client.post(
        "/api/v1/auth/password/reset", json={"token": unused_reset, "new_password": NEW_PASSWORD})
    assert reset.status_code == 400 and reset.json()["detail"]["code"] == "INVALID_RESET_TOKEN"
    confirm = await client.post(CONFIRM, json={"token": unused_confirm})
    assert confirm.status_code == 400 and confirm.json()["detail"]["code"] == "INVALID_EMAIL_TOKEN"


async def test_wrong_password_and_signed_out_are_refused(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user()
    r = await client.post(CHANGE, headers=u.headers, json=_body("n@example.com", "wrong-pass"))
    assert r.status_code == 401 and r.json()["detail"]["code"] == "INVALID_CREDENTIALS"
    assert (await client.post(CHANGE, json=_body("n@example.com"))).status_code == 401
    assert outbox == []


async def test_taken_address_gets_the_same_answer_and_no_mail(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    await make_user(email="taken@example.com")
    u = await make_user()
    taken = await client.post(CHANGE, headers=u.headers, json=_body("Taken@example.com"))
    free = await client.post(CHANGE, headers=u.headers, json=_body("free@example.com"))
    assert (taken.status_code, taken.json()) == (free.status_code, free.json())
    assert [m[0] for m in outbox] == ["free@example.com"]


async def test_address_registered_before_confirming_is_refused(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user(email="slow@example.com")
    await client.post(CHANGE, headers=u.headers, json=_body("contested@example.com"))
    await make_user(email="contested@example.com")
    r = await client.post(CONFIRM, json={"token": _token(outbox)})
    assert r.status_code == 400 and r.json()["detail"]["code"] == "INVALID_EMAIL_TOKEN"
    me = await client.get("/api/v1/auth/me", headers=u.headers)
    assert me.json()["email"] == "slow@example.com"


async def test_password_change_kills_a_pending_email_change(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user()
    await client.post(CHANGE, headers=u.headers, json=_body("pending@example.com"))
    changed = await client.post(
        "/api/v1/auth/change-password", headers=u.headers,
        json={"current_password": TEST_PASSWORD, "new_password": NEW_PASSWORD})
    assert changed.status_code == 204
    assert (await client.post(CONFIRM, json={"token": _token(outbox)})).status_code == 400


async def test_email_change_kills_reset_links_sent_to_the_old_address(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user(email="lost-mailbox@example.com")
    await client.post(
        "/api/v1/auth/password/forgot", json={"email": "lost-mailbox@example.com"})
    reset_token = _token(outbox)
    await client.post(CHANGE, headers=u.headers, json=_body("safe@example.com"))
    assert (await client.post(CONFIRM, json={"token": _token(outbox)})).status_code == 204
    r = await client.post(
        "/api/v1/auth/password/reset", json={"token": reset_token, "new_password": NEW_PASSWORD})
    assert r.status_code == 400


async def test_mail_to_one_address_is_capped_silently(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user()
    codes = [
        (await client.post(CHANGE, headers=u.headers, json=_body("victim@example.com"))).status_code
        for _ in range(7)
    ]
    assert codes == [202] * 7
    assert len(outbox) == 5


async def test_one_account_cannot_mail_many_strangers(
    client: AsyncClient, make_user: MakeUser, outbox: list,
) -> None:
    u = await make_user()
    for i in range(7):
        r = await client.post(CHANGE, headers=u.headers, json=_body(f"stranger{i}@example.com"))
        assert r.status_code == 202
    assert len(outbox) == 5


def test_confirmation_email_is_translated_and_carries_the_link() -> None:
    subjects = set()
    for locale in ("en", "fr", "es", "zh", "hi", "fa"):
        subject, body = email_service.render_email_change(locale, "https://x.test/c?token=abc")
        assert "https://x.test/c?token=abc" in body and "{minutes}" not in body
        subjects.add(subject)
    assert len(subjects) == 6
    assert len({email_service.render_email_changed(x)[1] for x in email_service._RESET}) == 6
