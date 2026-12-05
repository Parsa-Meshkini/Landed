"""Fixed-window, per-client-IP rate limiting as a FastAPI dependency.

Behind the Caddy proxy, uvicorn runs with `--proxy-headers` so `request.client.host` is the real
client IP from X-Forwarded-For.
"""

from collections.abc import Awaitable, Callable

from fastapi import Request, status

from app.core.errors import AppError
from app.core.store import get_store


def rate_limit(scope: str, limit: int | Callable[[], int], window_seconds: int
               ) -> Callable[[Request], Awaitable[None]]:
    async def _dependency(request: Request) -> None:
        max_requests = limit() if callable(limit) else limit
        client = request.client.host if request.client else "unknown"
        count, reset = await get_store().incr_window(
            f"rl:{scope}:{client}:{window_seconds}", window_seconds
        )
        if count > max_requests:
            raise AppError(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "RATE_LIMITED",
                f"Too many requests. Try again in {reset} seconds.",
                headers={"Retry-After": str(reset)},
            )

    return _dependency
