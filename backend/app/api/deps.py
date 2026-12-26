"""Shared API dependencies: DB session, current user, role & plan guards.

Usage in routers:
    async def handler(user: CurrentUser, db: DB): ...
    async def admin_only(user: AdminUser, db: DB): ...
    async def plus_only(user: PlusUser, db: DB): ...
"""

from datetime import timedelta
from typing import Annotated

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.security import InvalidToken, decode_token
from app.db.base import utcnow
from app.db.session import get_db
from app.models import User
from app.models.enums import Role
from app.services import auth_service, plans

bearer_scheme = HTTPBearer(auto_error=False, description="JWT access token")

DB = Annotated[AsyncSession, Depends(get_db)]

# Touch last_active_at at most this often (Day-90 retention KPI) to avoid a write per request.
_ACTIVE_TOUCH_INTERVAL = timedelta(minutes=5)


def _unauthorized(code: str = "UNAUTHORIZED", message: str = "Authentication required"
                  ) -> AppError:
    return AppError(status.HTTP_401_UNAUTHORIZED, code, message,
                    headers={"WWW-Authenticate": "Bearer"})


async def get_current_user(
    db: DB,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _unauthorized()
    try:
        claims = decode_token(credentials.credentials, "access")
    except InvalidToken as exc:
        message = "Access token expired" if exc.code == "TOKEN_EXPIRED" else "Invalid token"
        raise _unauthorized(exc.code, message) from exc
    if await auth_service.signed_out_everywhere(claims):
        raise _unauthorized("INVALID_TOKEN", "Invalid token")
    user = await db.get(User, claims.user_id)
    if user is None:
        raise _unauthorized("INVALID_TOKEN", "Invalid token")
    now = utcnow()
    last = plans._aware(user.last_active_at)
    if last is None or now - last > _ACTIVE_TOUCH_INTERVAL:
        user.last_active_at = now
        await db.commit()
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


async def require_admin(user: CurrentUser) -> User:
    if user.role != Role.ADMIN:
        raise AppError(status.HTTP_403_FORBIDDEN, "FORBIDDEN", "Admin access required")
    return user


async def require_plus(user: CurrentUser, db: DB) -> User:
    if not await plans.is_plus(db, user):
        raise AppError(status.HTTP_403_FORBIDDEN, "PLUS_REQUIRED",
                       "This feature needs Landed Plus or a Campus Pass")
    return user


AdminUser = Annotated[User, Depends(require_admin)]
PlusUser = Annotated[User, Depends(require_plus)]
