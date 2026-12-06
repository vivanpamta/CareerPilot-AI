"""Application configuration loaded from environment variables."""

import os
from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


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


class Settings(BaseModel):
    """Centralized configuration settings for the CareerPilot AI backend."""

    app_name: str = os.getenv("APP_NAME", "CareerPilot AI")
    app_version: str = "0.4.0"
    database_url: str = os.getenv(
        "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'careerpilot.db').as_posix()}"
    )
    frontend_origins: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "FRONTEND_ORIGIN", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]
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


settings = Settings()
