"""Password hashing (Argon2id) and JWT access/refresh tokens."""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal

import jwt
from pwdlib import PasswordHash

from app.core.config import get_settings

_password_hash = PasswordHash.recommended()  # Argon2id
# Verified against when the email is unknown, so login timing doesn't reveal accounts.
_DUMMY_HASH = _password_hash.hash("landed-dummy-password")
ALGORITHM = "HS256"
TokenType = Literal["access", "refresh"]


def hash_password(password: str) -> str:
    return _password_hash.hash(password)


def verify_password(password: str, hashed: str | None) -> bool:
    if not hashed:
        _password_hash.verify(password, _DUMMY_HASH)
        return False
    return _password_hash.verify(password, hashed)


@dataclass(frozen=True)
class TokenClaims:
    user_id: uuid.UUID
    token_type: TokenType
    jti: str
    expires_at: datetime
    issued_at: int = 0  # unix seconds, read from "iat" when decoding


def _encode(user_id: uuid.UUID, token_type: TokenType, lifetime: timedelta,
            extra: dict | None = None) -> tuple[str, TokenClaims]:
    now = datetime.now(UTC)
    claims = TokenClaims(user_id, token_type, uuid.uuid4().hex, now + lifetime)
    payload = {
        "sub": str(user_id),
        "type": token_type,
        "jti": claims.jti,
        "iat": now,
        "exp": claims.expires_at,
        **(extra or {}),
    }
    return jwt.encode(payload, get_settings().jwt_secret, algorithm=ALGORITHM), claims


def create_access_token(user_id: uuid.UUID, role: str) -> tuple[str, TokenClaims]:
    lifetime = timedelta(minutes=get_settings().jwt_access_expire_minutes)
    return _encode(user_id, "access", lifetime, {"role": role})


def create_refresh_token(user_id: uuid.UUID) -> tuple[str, TokenClaims]:
    return _encode(user_id, "refresh", timedelta(days=get_settings().jwt_refresh_expire_days))


class InvalidToken(Exception):
    def __init__(self, code: str = "INVALID_TOKEN") -> None:
        super().__init__(code)
        self.code = code


def decode_token(token: str, expected: TokenType) -> TokenClaims:
    try:
        payload = jwt.decode(
            token, get_settings().jwt_secret, algorithms=[ALGORITHM],
            options={"require": ["exp", "sub", "type", "jti"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise InvalidToken("TOKEN_EXPIRED") from exc
    except jwt.PyJWTError as exc:
        raise InvalidToken() from exc
    if payload.get("type") != expected:
        raise InvalidToken()
    try:
        user_id = uuid.UUID(payload["sub"])
    except ValueError as exc:
        raise InvalidToken() from exc
    return TokenClaims(
        user_id, expected, payload["jti"], datetime.fromtimestamp(payload["exp"], UTC),
        int(payload.get("iat", 0)),
    )
