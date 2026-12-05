from app.core.config import Settings


def test_cors_origins_parsed_from_comma_separated_string(monkeypatch) -> None:
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173, https://landed.app ,")
    assert Settings().cors_origins == ["http://localhost:5173", "https://landed.app"]


def test_production_flag(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    assert Settings().is_production
