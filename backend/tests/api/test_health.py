from collections.abc import AsyncIterator

from httpx import ASGITransport, AsyncClient

from app.db.session import get_db
from app.main import app


async def test_health_ok(client: AsyncClient, monkeypatch) -> None:
    from app.core.config import get_settings

    # Defensive: keep this assertion true even if a prior test left redis_url set.
    monkeypatch.setattr(get_settings(), "redis_url", "")
    r = await client.get("/api/v1/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["environment"] == "test"
    assert body["redis"] == "not_configured"


async def test_health_503_when_redis_configured_but_down(client: AsyncClient, monkeypatch) -> None:
    from app.core import store as store_mod
    from app.core.config import get_settings

    class DownStore(store_mod.MemoryStore):
        async def ping(self) -> bool:
            raise ConnectionError("redis down")

    monkeypatch.setattr(get_settings(), "redis_url", "redis://nowhere:6379/0")
    store_mod.set_store(DownStore())
    r = await client.get("/api/v1/health")
    assert r.status_code == 503
    assert r.json()["redis"] == "unavailable" and r.json()["database"] == "ok"


async def test_security_headers(client: AsyncClient) -> None:
    r = await client.get("/api/v1/health")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "strict-transport-security" not in r.headers  # production only


async def test_health_degraded_when_db_unavailable() -> None:
    class BrokenSession:
        async def execute(self, *_a, **_k):
            raise ConnectionError("db down")

    async def _broken() -> AsyncIterator[BrokenSession]:
        yield BrokenSession()

    app.dependency_overrides[get_db] = _broken
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
            r = await c.get("/api/v1/health")
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 503  # D5
    assert r.json() == {**r.json(), "status": "degraded", "database": "unavailable"}


async def test_cors_preflight_allows_frontend_origin(client: AsyncClient) -> None:
    r = await client.options(
        "/api/v1/health",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"},
    )
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert r.headers["access-control-allow-credentials"] == "true"


async def test_cors_rejects_unknown_origin(client: AsyncClient) -> None:
    r = await client.options(
        "/api/v1/health",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
    )
    assert "access-control-allow-origin" not in r.headers
