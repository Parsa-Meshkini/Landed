import json
import logging

from httpx import AsyncClient

from app.core.logging import JsonFormatter, request_id_var


async def test_request_id_generated_and_echoed(client: AsyncClient) -> None:
    r = await client.get("/api/v1/health")
    assert len(r.headers["x-request-id"]) == 32


async def test_safe_incoming_request_id_is_kept(client: AsyncClient) -> None:
    r = await client.get("/api/v1/health", headers={"X-Request-ID": "abc-123"})
    assert r.headers["x-request-id"] == "abc-123"


async def test_unsafe_incoming_request_id_is_replaced(client: AsyncClient) -> None:
    r = await client.get("/api/v1/health", headers={"X-Request-ID": "bad id\nInjected: 1"})
    assert r.headers["x-request-id"] != "bad id\nInjected: 1"


async def test_access_log_line(client: AsyncClient, caplog) -> None:
    with caplog.at_level(logging.INFO, logger="landed.access"):
        r = await client.get("/api/v1/auth/me")
    rec = next(r for r in caplog.records if r.name == "landed.access")
    assert rec.status == 401 and rec.path == "/api/v1/auth/me" and rec.duration_ms >= 0
    assert r.status_code == 401


def test_json_formatter_includes_request_id_and_extras() -> None:
    token = request_id_var.set("rid-1")
    try:
        record = logging.makeLogRecord({"name": "x", "msg": "hi %s", "args": ("there",),
                                        "levelname": "INFO", "status": 200})
        record.request_id = request_id_var.get()
        out = json.loads(JsonFormatter().format(record))
    finally:
        request_id_var.reset(token)
    assert out["msg"] == "hi there" and out["request_id"] == "rid-1" and out["status"] == 200


async def test_access_log_uses_route_without_parameter_values(client: AsyncClient, caplog) -> None:
    marker = "synthetic-report-reference"
    with caplog.at_level(logging.INFO, logger="landed.access"):
        await client.get(f"/api/v1/reports/verify/{marker}")
        await client.get(f"/missing/{marker}")
    records = [record for record in caplog.records if record.name == "landed.access"]
    assert [record.path for record in records] == ["/api/v1/reports/verify/{token}", "<unmatched>"]
    for record in records:
        assert marker not in record.getMessage()
        assert marker not in JsonFormatter().format(record)
