"""Application configuration loaded from environment variables."""

import logging
import os
from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

logger = logging.getLogger("careerpilot.config")


def _load_required_env(name: str) -> str:
    """Return a required environment variable or raise a clear startup error."""
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(
            f"{name} environment variable is required. Set it in backend/.env."
        )
    return value


def _load_positive_int(name: str, default: int) -> int:
    """Parse a positive integer environment variable."""
    raw = os.getenv(name, str(default)).strip()
    try:
        parsed = int(raw)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be an integer.") from exc
    if parsed <= 0:
        raise RuntimeError(f"{name} must be greater than zero.")
    return parsed


def _load_bool(name: str, default: bool) -> bool:
    """Parse a boolean environment variable."""
    raw = os.getenv(name)
    if raw is None:
        return default
    cleaned = raw.strip().lower()
    if cleaned in {"1", "true", "yes", "on"}:
        return True
    if cleaned in {"0", "false", "no", "off"}:
        return False
    return default


def parse_frontend_origins(raw_origins: str) -> list[str]:
    """Parse and normalize comma-separated CORS origins without trailing slashes."""
    origins: list[str] = []
    for item in raw_origins.split(","):
        cleaned = item.strip().rstrip("/")
        if cleaned and cleaned not in origins:
            origins.append(cleaned)
    return origins


class Settings(BaseModel):
    """Centralized configuration settings for the CareerPilot AI backend."""

    app_name: str = os.getenv("APP_NAME", "CareerPilot AI")
    app_version: str = "1.0.0"
    app_env: str = os.getenv("APP_ENV", "development").strip().lower() or "development"
    database_url: str = os.getenv(
        "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'careerpilot.db').as_posix()}"
    )
    frontend_origins: list[str] = parse_frontend_origins(
        os.getenv(
            "FRONTEND_ORIGIN", "http://localhost:5173,http://127.0.0.1:5173"
        )
    )
    jwt_secret_key: str = Field(
        default_factory=lambda: _load_required_env("JWT_SECRET_KEY"),
        repr=False,
    )
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256").strip() or "HS256"
    access_token_expire_minutes: int = _load_positive_int(
        "ACCESS_TOKEN_EXPIRE_MINUTES", 60
    )
    gemini_api_key: str = Field(
        default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip(),
        repr=False,
    )
    gemini_model: str = (
        os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite").strip()
        or "gemini-3.1-flash-lite"
    )
    max_resume_file_size_bytes: int = 5 * 1024 * 1024  # 5 MB
    rate_limit_enabled: bool = _load_bool("RATE_LIMIT_ENABLED", True)
    rate_limit_auth_max_requests: int = _load_positive_int(
        "RATE_LIMIT_AUTH_MAX_REQUESTS", 20
    )
    rate_limit_auth_window_seconds: int = _load_positive_int(
        "RATE_LIMIT_AUTH_WINDOW_SECONDS", 60
    )
    rate_limit_ai_max_requests: int = _load_positive_int(
        "RATE_LIMIT_AI_MAX_REQUESTS", 30
    )
    rate_limit_ai_window_seconds: int = _load_positive_int(
        "RATE_LIMIT_AI_WINDOW_SECONDS", 60
    )

    @property
    def is_production(self) -> bool:
        """Return True when running in production mode."""
        return self.app_env == "production"


settings = Settings()

if settings.is_production and len(settings.jwt_secret_key) < 32:
    raise RuntimeError(
        "JWT_SECRET_KEY must be at least 32 characters long in production mode."
    )

if settings.is_production and (
    not settings.frontend_origins or "*" in settings.frontend_origins
):
    raise RuntimeError(
        "FRONTEND_ORIGIN must specify explicit trusted origins in production mode; wildcards are not permitted."
    )

if settings.is_production and not settings.gemini_api_key:
    logger.warning(
        "GEMINI_API_KEY is not configured in production mode; AI endpoints will return HTTP 503 until set."
    )
