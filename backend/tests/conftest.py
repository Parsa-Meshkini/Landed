"""Test fixtures: in-memory SQLite (aiosqlite) database + httpx AsyncClient.

Models use portable types (Uuid, JSON→JSONB variant, VARCHAR enums), so the schema is
created with metadata.create_all here; migrations are verified against PostgreSQL in CI.
"""

import os

os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["CORS_ORIGINS"] = "http://localhost:5173"
os.environ["JWT_SECRET"] = "test-secret-0123456789abcdef0123456789abcdef"
# Compose sets REDIS_URL on the api service; the suite must stay hermetic (issue #65).
os.environ["REDIS_URL"] = ""

from collections.abc import AsyncIterator  # noqa: E402

import pytest  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import event  # noqa: E402
from sqlalchemy.ext.asyncio import (  # noqa: E402
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool  # noqa: E402

import app.models  # noqa: E402,F401
from app.db.base import Base  # noqa: E402
from app.db.session import get_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
async def engine() -> AsyncIterator[AsyncEngine]:
    eng = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(eng.sync_engine, "connect")
    def _fk_on(dbapi_conn, _):  # enforce FKs like Postgres
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield eng
    await eng.dispose()


@pytest.fixture
async def session_factory(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(engine, expire_on_commit=False)


@pytest.fixture
async def db(session_factory) -> AsyncIterator[AsyncSession]:
    async with session_factory() as session:
        yield session


@pytest.fixture
async def client(session_factory) -> AsyncIterator[AsyncClient]:
    async def _get_db() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _get_db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()


# --------------------------------------------------------------------------- shared helpers
import uuid  # noqa: E402
from collections.abc import Awaitable, Callable  # noqa: E402
from dataclasses import dataclass  # noqa: E402
from datetime import timedelta  # noqa: E402

from app.core.security import create_access_token, hash_password  # noqa: E402
from app.core.store import MemoryStore, set_store  # noqa: E402
from app.db.base import utcnow  # noqa: E402
from app.models import ConsentPreference, CreditAccount, Subscription, User  # noqa: E402
from app.models.enums import Role, SubscriptionStatus, SubscriptionTier  # noqa: E402
from app.services.codes import random_code  # noqa: E402

TEST_PASSWORD = "s3cure-pass!"


@pytest.fixture(autouse=True)
def _fresh_store() -> None:
    """Isolate rate-limit counters and token revocations per test."""
    set_store(MemoryStore())


@dataclass
class TestUser:
    user: User
    token: str

    @property
    def headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.token}"}


MakeUser = Callable[..., Awaitable[TestUser]]


@pytest.fixture
def make_user(session_factory) -> MakeUser:
    """`await make_user(tier="PLUS", role="ADMIN", email=...)` → TestUser(user, token, headers)."""

    async def _make(
        email: str | None = None,
        *,
        name: str = "Aisha Test",
        role: Role | str = Role.USER,
        tier: SubscriptionTier | str = SubscriptionTier.FREE,
        days: int = 30,
        **user_fields,
    ) -> TestUser:
        tier = SubscriptionTier(tier)
        async with session_factory() as s:
            user = User(
                email=email or f"user-{random_code(6).lower()}@example.com",
                name=name,
                password_hash=hash_password(TEST_PASSWORD),
                role=Role(role),
                referral_code=random_code(),
                **user_fields,
            )
            s.add(user)
            await s.flush()
            paid = tier != SubscriptionTier.FREE
            s.add(Subscription(
                user_id=user.id,
                tier=tier,
                status=SubscriptionStatus.TRIALING if tier == SubscriptionTier.CAMPUS_PASS
                else SubscriptionStatus.ACTIVE,
                current_period_end=utcnow() + timedelta(days=days) if paid else None,
            ))
            s.add(ConsentPreference(user_id=user.id))
            await s.commit()
            await s.refresh(user)
        token, _ = create_access_token(user.id, user.role.value, user.password_hash)
        return TestUser(user, token)

    return _make


BackdateAccount = Callable[[str, int], Awaitable[None]]


@pytest.fixture
def backdate_account(session_factory) -> BackdateAccount:
    """`await backdate_account(account_id, months)`: the account was added `months` months ago,
    so payments for those past months can be logged (#55 rejects months before `started_at`)."""

    async def _backdate(account_id: str, months: int) -> None:
        async with session_factory() as s:
            account = await s.get(CreditAccount, uuid.UUID(account_id))
            assert account is not None
            # Calendar months: a fixed number of days lands in the wrong month on some dates.
            now = utcnow()
            year, month = divmod(now.year * 12 + now.month - 1 - months, 12)
            account.started_at = now.replace(year=year, month=month + 1, day=1)
            await s.commit()

    return _backdate


@pytest.fixture
async def seeded(session_factory) -> None:
    """Run the idempotent seed (checklist, lessons, campus codes, partners, admin)."""
    from app.db.seed import run_seed

    async with session_factory() as s:
        await run_seed(s)
