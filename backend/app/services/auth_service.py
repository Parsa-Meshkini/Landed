"""Registration, login and refresh-token rotation."""

import contextlib
from datetime import UTC, datetime

from fastapi import Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import (
    InvalidToken,
    TokenClaims,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.core.store import get_store
from app.models import ConsentPreference, Subscription, User
from app.models.enums import Role
from app.schemas.auth import RegisterRequest, TokenResponse
from app.services import campus_pass, plans, referral_service
from app.services.codes import random_code


def _revoked_key(jti: str) -> str:
    return f"revoked-refresh:{jti}"


async def unique_referral_code(db: AsyncSession) -> str:
    while True:
        code = random_code()
        if await db.scalar(select(User.id).where(User.referral_code == code)) is None:
            return code


async def register(db: AsyncSession, body: RegisterRequest) -> User:
    email = body.email.lower()
    if await db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise AppError(status.HTTP_409_CONFLICT, "EMAIL_TAKEN",
                       "An account with this email already exists")
    user = User(
        email=email, name=body.name.strip(), password_hash=hash_password(body.password),
        role=Role.USER, locale=body.locale, referral_code=await unique_referral_code(db),
    )
    db.add(user)
    try:
        await db.flush()
    except IntegrityError as exc:  # concurrent signup with the same email
        await db.rollback()
        raise AppError(status.HTTP_409_CONFLICT, "EMAIL_TAKEN",
                       "An account with this email already exists") from exc
    db.add_all([Subscription(user_id=user.id), ConsentPreference(user_id=user.id)])
    await db.flush()
    # Codes are validated inside the same transaction: a bad code creates nothing.
    if body.referral_code:
        await referral_service.attach_referral(db, user, body.referral_code)
    if body.campus_code:
        await campus_pass.redeem(db, user, body.campus_code)
    await db.commit()
    return user


async def authenticate(db: AsyncSession, email: str, password: str) -> User:
    user = await db.scalar(select(User).where(func.lower(User.email) == email.lower()))
    if not verify_password(password, user.password_hash if user else None) or user is None:
        raise AppError(status.HTTP_401_UNAUTHORIZED, "INVALID_CREDENTIALS",
                       "Email or password is incorrect")
    return user


def set_refresh_cookie(response: Response, token: str, claims: TokenClaims) -> None:
    s = get_settings()
    max_age = int((claims.expires_at - datetime.now(UTC)).total_seconds())
    response.set_cookie(
        s.refresh_cookie_name, token, max_age=max_age, path=s.refresh_cookie_path,
        httponly=True, secure=s.cookie_secure, samesite="lax",
    )


def clear_refresh_cookie(response: Response) -> None:
    s = get_settings()
    response.delete_cookie(s.refresh_cookie_name, path=s.refresh_cookie_path,
                           httponly=True, secure=s.cookie_secure, samesite="lax")


async def issue_session(db: AsyncSession, user: User, response: Response) -> TokenResponse:
    access, _ = create_access_token(user.id, user.role.value)
    refresh, refresh_claims = create_refresh_token(user.id)
    set_refresh_cookie(response, refresh, refresh_claims)
    return TokenResponse(
        access_token=access,
        expires_in=get_settings().jwt_access_expire_minutes * 60,
        user=await plans.user_out(db, user),
    )


async def revoke(claims: TokenClaims) -> None:
    ttl = int((claims.expires_at - datetime.now(UTC)).total_seconds())
    if ttl > 0:
        await get_store().set_flag(_revoked_key(claims.jti), ttl)


async def rotate_refresh(db: AsyncSession, token: str | None) -> User:
    """Validate the refresh cookie, revoke it (rotation), and return its user."""
    invalid = AppError(status.HTTP_401_UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                       "Session expired, please log in again")
    if not token:
        raise invalid
    try:
        claims = decode_token(token, "refresh")
    except InvalidToken as exc:
        raise invalid from exc
    if await get_store().has_flag(_revoked_key(claims.jti)):
        raise invalid
    user = await db.get(User, claims.user_id)
    if user is None:
        raise invalid
    await revoke(claims)
    return user


async def logout(token: str | None) -> None:
    if not token:
        return
    with contextlib.suppress(InvalidToken):
        await revoke(decode_token(token, "refresh"))
