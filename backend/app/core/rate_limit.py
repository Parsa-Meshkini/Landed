"""Fixed-window rate limiting as a FastAPI dependency.

Behind the Caddy proxy, uvicorn runs with `--proxy-headers` so `request.client.host` is the real
client IP from X-Forwarded-For. Pass `identity` to count a smaller bucket (one account, one
browser) instead of the whole IP. An identity that returns None skips that limiter.
"""

from collections.abc import Awaitable, Callable

from fastapi import Request, status

from app.core.errors import AppError
from app.core.store import get_store

Identity = Callable[[Request], str | None | Awaitable[str | None]]


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def rate_limit(
    scope: str,
    limit: int | Callable[[], int],
    window_seconds: int,
    *,
    identity: Identity | None = None,
) -> Callable[[Request], Awaitable[None]]:
    async def _dependency(request: Request) -> None:
        if identity is None:
            who: str | None = client_ip(request)
        else:
            resolved = identity(request)
            who = await resolved if isinstance(resolved, Awaitable) else resolved
        if who is None:
            return
        max_requests = limit() if callable(limit) else limit
        count, reset = await get_store().incr_window(
            f"rl:{scope}:{who}:{window_seconds}", window_seconds
        )
        if count > max_requests:
            raise AppError(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "RATE_LIMITED",
                f"Too many requests. Try again in {reset} seconds.",
                headers={"Retry-After": str(reset)},
            )

    return _dependency
