import asyncio

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.store import get_store
from app.db.session import get_db
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


async def _check(coro) -> bool:
    try:
        async with asyncio.timeout(2.0):
            await coro
        return True
    except Exception:
        return False


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Liveness + dependency check",
    responses={503: {"model": HealthResponse, "description": "A dependency is unavailable"}},
)
async def health(response: Response, db: AsyncSession = Depends(get_db)) -> HealthResponse:
    """200 when all dependencies respond; 503 (same body) when the DB — or Redis, if
    configured — is unavailable, so platform health checks catch outages (decision D5)."""
    settings = get_settings()
    db_ok = await _check(db.execute(text("SELECT 1")))
    redis_state = "not_configured"
    if settings.redis_url:
        redis_state = "ok" if await _check(get_store().ping()) else "unavailable"
    healthy = db_ok and redis_state != "unavailable"
    if not healthy:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return HealthResponse(
        status="ok" if healthy else "degraded",
        version=settings.app_version,
        environment=settings.app_env,
        database="ok" if db_ok else "unavailable",
        redis=redis_state,
    )
