"""Structured logging + request IDs.

Every request gets an `X-Request-ID` (taken from the incoming header when it looks safe,
otherwise generated) that is echoed in the response and attached to every log line written
while handling it. One access line is logged per request with method, path, status and
duration. Uvicorn's own access log is disabled to avoid duplicates.
"""

import contextvars
import json
import logging
import re
import sys
import time
import uuid
from datetime import UTC, datetime

from fastapi import FastAPI, Request, Response

from app.core.config import Settings, get_settings

request_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")
_SAFE_ID = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
access_logger = logging.getLogger("landed.access")


class _RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get()
        return True


class JsonFormatter(logging.Formatter):
    _RESERVED = set(vars(logging.makeLogRecord({}))) | {"message", "asctime", "request_id"}

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": datetime.fromtimestamp(record.created, UTC).isoformat(timespec="milliseconds"),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "request_id": getattr(record, "request_id", "-"),
        }
        payload.update({k: v for k, v in vars(record).items() if k not in self._RESERVED})
        if record.exc_info:
            payload["exc"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def configure_logging(settings: Settings) -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.addFilter(_RequestIdFilter())
    if settings.effective_log_format == "json":
        handler.setFormatter(JsonFormatter())
    else:
        handler.setFormatter(logging.Formatter(
            "%(asctime)s %(levelname)-5s [%(request_id)s] %(name)s: %(message)s"
        ))
    root = logging.getLogger()
    root.handlers[:] = [handler]
    root.setLevel(settings.log_level.upper())
    for name in ("uvicorn", "uvicorn.error"):
        logging.getLogger(name).handlers[:] = []
        logging.getLogger(name).propagate = True
    logging.getLogger("uvicorn.access").disabled = True


def install_request_context(app: FastAPI) -> None:
    prefix = get_settings().api_v1_prefix

    @app.middleware("http")
    async def _request_context(request: Request, call_next) -> Response:
        incoming = request.headers.get("x-request-id", "")
        rid = incoming if _SAFE_ID.match(incoming) else uuid.uuid4().hex
        token = request_id_var.set(rid)
        start = time.perf_counter()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            response.headers["X-Request-ID"] = rid
            return response
        finally:
            # Log the matched route only. Raw URLs can contain private link values.
            path = getattr(request.scope.get("route"), "path", "<unmatched>")
            # Included routers can expose their local template without the API prefix.
            if (path != "<unmatched>" and request.url.path.startswith(f"{prefix}/")
                    and not path.startswith(f"{prefix}/")):
                path = prefix + path
            if path != f"{prefix}/health":  # keep health-check noise out
                access_logger.info(
                    "%s %s %s", request.method, path, status_code,
                    extra={
                        "method": request.method,
                        "path": path,
                        "status": status_code,
                        "duration_ms": round((time.perf_counter() - start) * 1000, 1),
                        "client_ip": request.client.host if request.client else None,
                    },
                )
            request_id_var.reset(token)
