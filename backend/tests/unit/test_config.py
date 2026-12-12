from app.core.config import Settings


def test_cors_origins_parsed_from_comma_separated_string(monkeypatch) -> None:
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173, https://landed.app ,")
    assert Settings().cors_origins == ["http://localhost:5173", "https://landed.app"]


import pytest  # noqa: E402
from pydantic import ValidationError  # noqa: E402


def test_production_flag(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("JWT_SECRET", "x" * 40)
    monkeypatch.setenv("SEED_ADMIN_PASSWORD", "a-real-admin-password")
    assert Settings().is_production


def test_production_refuses_default_secrets(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("JWT_SECRET", raising=False)
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(_env_file=None)


_PROD_OK = {
    "APP_ENV": "production",
    "JWT_SECRET": "q8Zr2vK0pX7mN4tB1yW6sD9fH3jL5cE8aG0uR2iO",
    "SEED_ADMIN_PASSWORD": "S0me-real-pass!",
    "DATABASE_URL": "postgresql+asyncpg://landed:Xk29vLq8pM3n@db:5432/landed",
}


def _prod(monkeypatch, **overrides: str) -> Settings:
    for key, value in {**_PROD_OK, **overrides}.items():
        monkeypatch.setenv(key, value)
    return Settings(_env_file=None)


def test_production_accepts_real_secrets(monkeypatch) -> None:
    assert _prod(monkeypatch).is_production


@pytest.mark.parametrize(
    "secret",
    [
        "dev-only-jwt-secret-change-me-0123456789",  # root .env.example / docker-compose.yml (#60)
        "change-me-to-a-long-random-string",  # backend/.env.example
        "dev-insecure-change-me-0123456789abcdef",  # the code default
        "DEV-ONLY-0123456789abcdefghijklmnopqrstuvwxyz",
    ],
)
def test_production_refuses_published_jwt_secrets(monkeypatch, secret: str) -> None:
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        _prod(monkeypatch, JWT_SECRET=secret)


def test_production_refuses_placeholder_admin_password(monkeypatch) -> None:
    with pytest.raises(ValidationError, match="SEED_ADMIN_PASSWORD"):
        _prod(monkeypatch, SEED_ADMIN_PASSWORD="change-me-admin")


@pytest.mark.parametrize(
    "url",
    [
        "postgresql+asyncpg://landed:landed@db:5432/landed",  # docker compose + .env.example
        "postgres://postgres:postgres@db.example.net/app",
    ],
)
def test_production_refuses_example_database_password(monkeypatch, url: str) -> None:
    with pytest.raises(ValidationError, match="DATABASE_URL"):
        _prod(monkeypatch, DATABASE_URL=url)


def test_development_keeps_its_convenient_defaults(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("JWT_SECRET", "dev-only-jwt-secret-change-me-0123456789")
    monkeypatch.setenv("DATABASE_URL", "postgresql+asyncpg://landed:landed@localhost:5432/landed")
    assert Settings(_env_file=None).app_env == "development"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("postgres://u:p@h:5432/db", "postgresql+asyncpg://u:p@h:5432/db"),
        ("postgresql://u:p@h/db?sslmode=require&channel_binding=require",
         "postgresql+asyncpg://u:p@h/db?ssl=require"),
        ("postgresql+asyncpg://u:p@h/db", "postgresql+asyncpg://u:p@h/db"),
        ("sqlite+aiosqlite:///:memory:", "sqlite+aiosqlite:///:memory:"),
    ],
)
def test_database_url_normalized(monkeypatch, raw: str, expected: str) -> None:
    monkeypatch.setenv("DATABASE_URL", raw)
    assert Settings(_env_file=None).database_url == expected
