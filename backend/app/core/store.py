"""Tiny key-value store for counters, TTL flags and short-lived values.

Backed by Redis when `REDIS_URL` is set (required in production so limits and revocations are
shared across workers), otherwise by an in-process dict (dev/tests).
"""

import time
from typing import Protocol

from redis.asyncio import Redis

from app.core.config import get_settings


class Store(Protocol):
    async def incr_window(self, key: str, window_seconds: int) -> tuple[int, int]:
        """Increment a fixed-window counter. Returns (count, seconds_until_reset)."""

    async def set_flag(self, key: str, ttl_seconds: int) -> None: ...

    async def has_flag(self, key: str) -> bool: ...

    async def set_value(self, key: str, value: str, ttl_seconds: int) -> None: ...

    async def get_value(self, key: str) -> str | None: ...

    async def pop_value(self, key: str) -> str | None:
        """Read and delete in one step, so only one caller ever gets the value."""

    async def ping(self) -> bool: ...


class MemoryStore:
    def __init__(self) -> None:
        self._data: dict[str, tuple[int, float]] = {}
        self._values: dict[str, tuple[str, float]] = {}

    def _get(self, key: str) -> tuple[int, float] | None:
        item = self._data.get(key)
        if item and item[1] <= time.monotonic():
            self._data.pop(key, None)
            return None
        return item

    async def incr_window(self, key: str, window_seconds: int) -> tuple[int, int]:
        item = self._get(key)
        if item is None:
            item = (0, time.monotonic() + window_seconds)
        count, expires = item[0] + 1, item[1]
        self._data[key] = (count, expires)
        return count, max(1, int(expires - time.monotonic()))

    async def set_flag(self, key: str, ttl_seconds: int) -> None:
        self._data[key] = (1, time.monotonic() + ttl_seconds)

    async def has_flag(self, key: str) -> bool:
        return self._get(key) is not None

    async def set_value(self, key: str, value: str, ttl_seconds: int) -> None:
        self._values[key] = (value, time.monotonic() + ttl_seconds)

    async def get_value(self, key: str) -> str | None:
        item = self._values.get(key)
        if item is None or item[1] <= time.monotonic():
            self._values.pop(key, None)
            return None
        return item[0]

    async def pop_value(self, key: str) -> str | None:
        value = await self.get_value(key)
        self._values.pop(key, None)
        return value

    async def ping(self) -> bool:
        return True

    def clear(self) -> None:
        self._data.clear()
        self._values.clear()


class RedisStore:
    def __init__(self, client: Redis) -> None:
        self._r = client

    async def incr_window(self, key: str, window_seconds: int) -> tuple[int, int]:
        async with self._r.pipeline(transaction=True) as pipe:
            pipe.incr(key)
            pipe.expire(key, window_seconds, nx=True)
            pipe.ttl(key)
            count, _, ttl = await pipe.execute()
        return int(count), max(1, int(ttl))

    async def set_flag(self, key: str, ttl_seconds: int) -> None:
        await self._r.set(key, "1", ex=max(1, ttl_seconds))

    async def has_flag(self, key: str) -> bool:
        return bool(await self._r.exists(key))

    async def set_value(self, key: str, value: str, ttl_seconds: int) -> None:
        await self._r.set(key, value, ex=max(1, ttl_seconds))

    async def get_value(self, key: str) -> str | None:
        value = await self._r.get(key)
        return None if value is None else str(value)

    async def pop_value(self, key: str) -> str | None:
        value = await self._r.getdel(key)
        return None if value is None else str(value)

    async def ping(self) -> bool:
        return bool(await self._r.ping())


_store: Store | None = None


def get_store() -> Store:
    global _store
    if _store is None:
        url = get_settings().redis_url
        _store = RedisStore(Redis.from_url(url, decode_responses=True)) if url else MemoryStore()
    return _store


def set_store(store: Store | None) -> None:
    """Override the store (tests)."""
    global _store
    _store = store
