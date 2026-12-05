"""Every error uses the standard shape {"detail": {"code", "message"}}."""

from httpx import AsyncClient


async def test_unknown_route_is_standard_404(client: AsyncClient) -> None:
    r = await client.get("/api/v1/does-not-exist")
    assert r.status_code == 404
    assert r.json()["detail"]["code"] == "NOT_FOUND"


async def test_validation_error_shape(client: AsyncClient) -> None:
    r = await client.post("/api/v1/auth/login", json={"email": "not-an-email", "password": ""})
    assert r.status_code == 422
    detail = r.json()["detail"]
    assert detail["code"] == "VALIDATION_ERROR"
    assert {tuple(e["loc"]) for e in detail["errors"]} == {("body", "email"), ("body", "password")}


async def test_planned_endpoint_returns_501(client: AsyncClient) -> None:
    r = await client.get("/api/v1/checklist")
    assert r.status_code == 501
    assert r.json()["detail"] == {
        "code": "NOT_IMPLEMENTED",
        "message": "Planned endpoint — ships in K-2.1",
    }
