"""Every error uses the standard shape {"detail": {"code", "message"}}."""

from httpx import AsyncClient


async def test_unknown_route_is_standard_404(client: AsyncClient) -> None:
    r = await client.get("/api/v1/does-not-exist")
    assert r.status_code == 404
    assert r.json()["detail"]["code"] == "NOT_FOUND"


async def test_validation_error_shape(client: AsyncClient) -> None:
    r = await client.post("/api/v1/auth/login", json={"email": "x", "password": ""})
    assert r.status_code == 422
    detail = r.json()["detail"]
    assert detail["code"] == "VALIDATION_ERROR"
    assert {tuple(e["loc"]) for e in detail["errors"]} == {("body", "email"), ("body", "password")}


async def test_unauthenticated_error_shape(client: AsyncClient) -> None:
    r = await client.get("/api/v1/checklist")
    assert r.status_code == 401
    assert r.json()["detail"]["code"] == "UNAUTHORIZED"
    assert r.headers["www-authenticate"] == "Bearer"


async def test_method_not_allowed_shape(client: AsyncClient) -> None:
    r = await client.put("/api/v1/health")
    assert r.status_code == 405
    assert r.json()["detail"]["code"] == "METHOD_NOT_ALLOWED"
