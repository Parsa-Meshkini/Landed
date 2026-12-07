"""Campus Pass guess limits shared by sign-up, profile, and billing.

A code attempt on any of those paths draws from the same two buckets, so creating
another account or using a different route does not buy a new budget:

- per signed-in user, ``rate_limit_campus_pass_per_hour`` (an anonymous sign-up
  guess is keyed by IP instead, because there is no user yet)
- per IP, ``rate_limit_campus_pass_ip_per_hour``, a higher ceiling so a room can
  redeem while one network cannot multiply the per-user budget

Sign-up and profile only count when the body includes a campus code. A normal
registration or a profile save is not a guess.
"""

import json

from fastapi import Request

from app.core.config import get_settings
from app.core.rate_limit import client_ip, rate_limit
from app.core.security import InvalidToken, decode_token


async def _body(request: Request) -> dict | None:
    try:
        payload = await request.json()
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def _has_campus_code(payload: dict | None) -> bool:
    if not payload:
        return False
    raw = payload.get("campus_code")
    return isinstance(raw, str) and bool(raw.strip())


def user_or_ip_key(request: Request) -> str:
    """`u:` and `ip:` stay in separate namespaces so an id can never match an address."""
    header = request.headers.get("authorization", "")
    if header.lower().startswith("bearer "):
        try:
            user_id = decode_token(header.split(" ", 1)[1].strip(), "access").user_id
            return f"u:{user_id}"
        except InvalidToken:
            pass
    return f"ip:{client_ip(request)}"


def ip_key(request: Request) -> str:
    return f"ip:{client_ip(request)}"


async def user_key_when_code(request: Request) -> str | None:
    if not _has_campus_code(await _body(request)):
        return None
    return user_or_ip_key(request)


async def ip_key_when_code(request: Request) -> str | None:
    if not _has_campus_code(await _body(request)):
        return None
    return ip_key(request)


def _per_hour():
    return get_settings().rate_limit_campus_pass_per_hour


def _per_ip_hour():
    return get_settings().rate_limit_campus_pass_ip_per_hour


# IP ceiling first. FastAPI stops when a dependency raises, so every attempt is
# counted against the network before the tighter per-user bucket can reject it.
campus_pass_ip_limit = rate_limit("campus-pass-ip", _per_ip_hour, 3600, identity=ip_key)
campus_pass_user_limit = rate_limit("campus-pass", _per_hour, 3600, identity=user_or_ip_key)
campus_pass_ip_limit_if_code = rate_limit(
    "campus-pass-ip", _per_ip_hour, 3600, identity=ip_key_when_code
)
campus_pass_user_limit_if_code = rate_limit(
    "campus-pass", _per_hour, 3600, identity=user_key_when_code
)
