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
