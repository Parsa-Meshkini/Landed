"""Application settings loaded from environment variables / `.env` (Pydantic Settings)."""

from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

# Any secret containing one of these is a placeholder copied from code, .env.example, a README or
# render.yaml, and is public. Production refuses to start with one (#60).
_PLACEHOLDER_MARKERS = ("change-me", "changeme", "change_me", "dev-only", "insecure", "example",
                        "placeholder", "replace-me", "your-secret")
# Database passwords that ship in docker-compose files and .env.example.
_EXAMPLE_DB_PASSWORDS = frozenset({"landed", "postgres", "password"})


def _looks_like_placeholder(value: str) -> bool:
    folded = value.casefold()
    return any(marker in folded for marker in _PLACEHOLDER_MARKERS)


def _database_password(url: str) -> str | None:
    from urllib.parse import urlsplit

    try:
        return urlsplit(url).password
    except ValueError:
        return None


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Landed API"
    app_version: str = "0.1.0"
    app_env: Literal["development", "test", "staging", "production"] = "development"
    api_v1_prefix: str = "/api/v1"

    database_url: str = "postgresql+asyncpg://landed:landed@localhost:5432/landed"

    jwt_secret: str = "dev-insecure-change-me-0123456789abcdef"
    jwt_access_expire_minutes: int = 15
    jwt_refresh_expire_days: int = 30

    # Logging: "json" (one object per line, for log aggregators) or "console". Default: json
    # outside development/test.
    log_level: str = "INFO"
    log_format: Literal["json", "console"] | None = None

    # Redis (rate limiting + refresh-token revocation). Empty = in-process memory (dev/tests only).
    redis_url: str = ""

    # Refresh-token cookie (D1: same-origin proxy, so SameSite=Lax works).
    refresh_cookie_name: str = "landed_refresh"
    refresh_cookie_path: str = "/api/v1/auth"
    refresh_cookie_secure: bool | None = None  # default: True in production
    # Reuse grace for rotated refresh tokens. Two requests that present the same cookie at once
    # (two tabs, React StrictMode, a flaky network retry) would otherwise log the user out:
    # the first rotates the token, the second arrives with the now-revoked one. For this many
    # seconds after its FIRST rotation, the old token may be exchanged again, unless its
    # successor was revoked (logout). 0 = strict rotation, no grace.
    refresh_reuse_grace_seconds: int = Field(10, ge=0, le=60)

    # Rate limits. Login is counted per account (IP + email) so a campus network can sign
    # in, plus a per-IP ceiling so one address can't try every account. Register and refresh
    # have their own buckets: a room of about 50 people opening the app, signing up and coming
    # back must not lock each other out (issue #34). Refresh per browser stays tighter.
    rate_limit_auth_per_minute: int = 10
    rate_limit_auth_ip_per_minute: int = 300
    rate_limit_register_per_minute: int = 120
    rate_limit_refresh_per_minute: int = 30
    rate_limit_refresh_ip_per_minute: int = 600
    # Campus Pass guesses, shared by sign-up (when a code is sent), profile, and billing.
    # Per user (10/hour) plus a per-IP ceiling so new accounts cannot multiply the budget.
    # 100/hour fits a room of about 50 redeeming once, with a little room for a typo.
    rate_limit_campus_pass_per_hour: int = 10
    rate_limit_campus_pass_ip_per_hour: int = 100

    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]
    frontend_url: str = "http://localhost:5173"

    # Outgoing email. "log" prints the message instead of sending it (dev/tests; in production
    # it never prints links). "smtp" works with Postmark, SES, Resend and any other SMTP relay.
    email_backend: Literal["log", "smtp"] = "log"
    email_from: str = "Landed <no-reply@landed.example>"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    # Maintainer address for problems that need a person, e.g. a subscription Stripe won't cancel.
    alert_email: str = ""
    password_reset_ttl_minutes: int = Field(30, ge=5, le=120)
    # 429s only hit the abusive client (per IP, and per IP+email). The mail cap per address is
    # silent: over it we still answer 202 but send nothing. Its window is the link lifetime, so
    # whenever the cap is hit the inbox already holds a link that still works.
    rate_limit_password_reset_ip_per_hour: int = 60
    rate_limit_password_reset_account_per_hour: int = 10
    password_reset_mails_per_address: int = 5

    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    stripe_plus_price_id: str = ""

    seed_admin_email: str = "admin@example.com"
    seed_admin_password: str = "change-me-admin"

    @field_validator("database_url", mode="after")
    @classmethod
    def _normalize_database_url(cls, value: str) -> str:
        """Accept provider URLs as-is (Render/Neon/Supabase/Heroku style):
        postgres:// or postgresql:// → postgresql+asyncpg://, and libpq's `sslmode=` →
        asyncpg's `ssl=`; drops libpq-only params asyncpg rejects."""
        from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

        parts = urlsplit(value)
        if parts.scheme in ("postgres", "postgresql"):
            parts = parts._replace(scheme="postgresql+asyncpg")
        if parts.scheme != "postgresql+asyncpg":
            return value
        query = []
        for key, val in parse_qsl(parts.query, keep_blank_values=True):
            if key == "sslmode":
                query.append(("ssl", val))
            elif key not in ("channel_binding", "options"):
                query.append((key, val))
        return urlunsplit(parts._replace(query=urlencode(query)))

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [o.strip() for o in value.split(",") if o.strip()]
        return value

    @model_validator(mode="after")
    def _no_default_secrets_in_production(self) -> "Settings":
        if self.app_env == "production":
            insecure = [
                name
                for name in ("JWT_SECRET", "SEED_ADMIN_PASSWORD")
                if _looks_like_placeholder(getattr(self, name.lower()))
            ]
            if len(self.jwt_secret) < 32 and "JWT_SECRET" not in insecure:
                insecure.append("JWT_SECRET (min 32 chars)")
            if _database_password(self.database_url) in _EXAMPLE_DB_PASSWORDS:
                insecure.append("DATABASE_URL (example database password)")
            if insecure:
                raise ValueError(f"Insecure default settings in production: {', '.join(insecure)}")
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def effective_log_format(self) -> str:
        if self.log_format:
            return self.log_format
        return "console" if self.app_env in ("development", "test") else "json"

    @property
    def cookie_secure(self) -> bool:
        if self.refresh_cookie_secure is not None:
            return self.refresh_cookie_secure
        return self.app_env in ("production", "staging")


@lru_cache
def get_settings() -> Settings:
    return Settings()
