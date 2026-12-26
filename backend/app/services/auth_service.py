"""Registration, login and refresh-token rotation."""

import contextlib
import hashlib
import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi import Response, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.password_policy import is_weak_password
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


def _reset_key(token: str) -> str:
    return f"pwreset:{hashlib.sha256(token.encode()).hexdigest()}"


def _email_change_key(token: str) -> str:
    return f"emailchange:{hashlib.sha256(token.encode()).hexdigest()}"


def _credentials_fingerprint(user: User) -> str:
    """Binds an emailed link to the current email and password: changing either kills it."""
    return hashlib.sha256(f"{user.email}:{user.password_hash}".encode()).hexdigest()[:16]


def _grace_key(jti: str) -> str:
    """Rotated token jti -> its successor's jti, kept for `refresh_reuse_grace_seconds`."""
    return f"refresh-grace:{jti}"


@dataclass(frozen=True)
class RefreshGrant:
    user: User
    # Set only on a token's first rotation: the caller links it to the successor so the
    # grace window starts once and can't be extended by reusing the old token again.
    rotated: TokenClaims | None


async def unique_referral_code(db: AsyncSession) -> str:
    while True:
        code = random_code()
        if await db.scalar(select(User.id).where(User.referral_code == code)) is None:
            return code


async def register(db: AsyncSession, body: RegisterRequest) -> User:
    email = body.email.lower()
    if is_weak_password(body.password, email=email, name=body.name):
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "WEAK_PASSWORD",
                       "This password is too common or easy to guess")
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


async def issue_session(db: AsyncSession, user: User, response: Response,
                        rotated_from: TokenClaims | None = None) -> TokenResponse:
    access, _ = create_access_token(user.id, user.role.value, user.password_hash)
    refresh, refresh_claims = create_refresh_token(user.id, user.password_hash)
    grace = get_settings().refresh_reuse_grace_seconds
    if rotated_from is not None and grace > 0:
        await get_store().set_value(_grace_key(rotated_from.jti), refresh_claims.jti, grace)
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


async def rotate_refresh(db: AsyncSession, token: str | None) -> RefreshGrant:
    """Validate the refresh cookie and revoke it (rotation).

    A token that was already rotated is accepted again only inside its reuse grace window
    and only while its successor is still valid. That covers concurrent refreshes with the
    same cookie (several tabs, React StrictMode) without letting a logged-out session back in.
    """
    invalid = AppError(status.HTTP_401_UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                       "Session expired, please log in again")
    if not token:
        raise invalid
    try:
        claims = decode_token(token, "refresh")
    except InvalidToken as exc:
        raise invalid from exc
    store = get_store()
    first_use = not await store.has_flag(_revoked_key(claims.jti))
    if not first_use:
        successor = await store.get_value(_grace_key(claims.jti))
        if successor is None or await store.has_flag(_revoked_key(successor)):
            raise invalid
    user = await db.get(User, claims.user_id)
    if user is None or not claims.matches_password(user.password_hash):
        raise invalid
    if first_use:
        await revoke(claims)
    return RefreshGrant(user=user, rotated=claims if first_use else None)


async def _update_if_unchanged(db: AsyncSession, user: User, **values: str) -> bool:
    """Compare-and-swap on the credentials the caller just validated against. False means
    another request changed them in between, so that validation no longer holds.
    A new password ends every session: tokens carry a fingerprint of the old hash."""
    result = await db.execute(
        update(User)
        .where(
            User.id == user.id, User.email == user.email,
            User.password_hash == user.password_hash,
        )
        .values(**values)
    )
    await db.commit()
    return result.rowcount == 1


async def change_password(
    db: AsyncSession, user: User, current_password: str, new_password: str,
) -> None:
    wrong_password = AppError(
        status.HTTP_401_UNAUTHORIZED,
        "INVALID_CREDENTIALS",
        "Current password is incorrect",
    )
    if not verify_password(current_password, user.password_hash):
        raise wrong_password
    if is_weak_password(new_password, email=user.email, name=user.name):
        raise AppError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "WEAK_PASSWORD",
            "This password is too common or easy to guess",
        )
    if not await _update_if_unchanged(db, user, password_hash=hash_password(new_password)):
        raise wrong_password


async def start_email_change(
    db: AsyncSession, user: User, current_password: str, new_email: str,
) -> str | None:
    """Return a one-time token to send to the new address, or None if that address already
    has an account. The caller answers the same either way. Nothing changes until confirmed."""
    if not verify_password(current_password, user.password_hash):
        raise AppError(status.HTTP_401_UNAUTHORIZED, "INVALID_CREDENTIALS",
                       "Current password is incorrect")
    if await db.scalar(select(User.id).where(func.lower(User.email) == new_email)):
        return None
    token = secrets.token_urlsafe(32)
    await get_store().set_value(
        _email_change_key(token), f"{user.id}:{_credentials_fingerprint(user)}:{new_email}",
        get_settings().password_reset_ttl_minutes * 60)
    return token


async def confirm_email_change(db: AsyncSession, token: str) -> tuple[str, str]:
    """Apply the change. Returns (previous email, locale) so the caller can warn that address."""
    invalid = AppError(status.HTTP_400_BAD_REQUEST, "INVALID_EMAIL_TOKEN",
                       "This confirmation link is invalid or has expired")
    stored = await get_store().pop_value(_email_change_key(token))
    if stored is None:
        raise invalid
    user_id, fingerprint, new_email = stored.split(":", 2)
    user = await db.get(User, uuid.UUID(user_id))
    if user is None or fingerprint != _credentials_fingerprint(user):
        raise invalid
    old_email, locale = user.email, user.locale.value
    try:
        changed = await _update_if_unchanged(db, user, email=new_email)
    except IntegrityError as exc:  # someone registered the address after the link was sent
        await db.rollback()
        raise invalid from exc
    if not changed:
        raise invalid
    return old_email, locale


async def start_password_reset(db: AsyncSession, email: str) -> tuple[User, str] | None:
    """Return (user, one-time token) for a known email, else None. The caller answers the
    same either way. The token is bound to the current email and password, so using it (or
    changing either any other way) makes it dead: no delete needed."""
    user = await db.scalar(select(User).where(func.lower(User.email) == email.strip().lower()))
    if user is None:
        return None
    token = secrets.token_urlsafe(32)
    ttl = get_settings().password_reset_ttl_minutes * 60
    await get_store().set_value(
        _reset_key(token), f"{user.id}:{_credentials_fingerprint(user)}", ttl)
    return user, token


async def reset_password(db: AsyncSession, token: str, new_password: str) -> None:
    invalid = AppError(status.HTTP_400_BAD_REQUEST, "INVALID_RESET_TOKEN",
                       "This reset link is invalid or has expired")
    stored = await get_store().get_value(_reset_key(token))
    if stored is None:
        raise invalid
    user_id, _, fingerprint = stored.partition(":")
    user = await db.get(User, uuid.UUID(user_id))
    if user is None or fingerprint != _credentials_fingerprint(user):
        raise invalid
    if is_weak_password(new_password, email=user.email, name=user.name):
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "WEAK_PASSWORD",
                       "This password is too common or easy to guess")
    if not await _update_if_unchanged(db, user, password_hash=hash_password(new_password)):
        raise invalid


async def logout(token: str | None) -> None:
    if not token:
        return
    with contextlib.suppress(InvalidToken):
        await revoke(decode_token(token, "refresh"))
