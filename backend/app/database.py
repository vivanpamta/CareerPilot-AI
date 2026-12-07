"""Database engine, session, and initialization helpers."""

from collections.abc import Generator
from typing import Any
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.config import settings


def normalize_database_url(raw_url: str) -> str:
    """Normalize PostgreSQL URLs to use SQLAlchemy's psycopg 3 driver."""
    cleaned = (raw_url or "").strip()
    if cleaned.startswith("postgres://"):
        return f"postgresql+psycopg://{cleaned[len('postgres://'):]}"
    if cleaned.startswith("postgresql://"):
        return f"postgresql+psycopg://{cleaned[len('postgresql://'):]}"
    return cleaned


def build_engine_kwargs(database_url: str) -> dict[str, Any]:
    """Return engine kwargs tailored for SQLite or managed PostgreSQL (Neon)."""
    if database_url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    return {
        "pool_pre_ping": True,
        "pool_recycle": 300,
        "pool_size": 5,
        "max_overflow": 5,
    }


DATABASE_URL = normalize_database_url(settings.database_url)
engine = create_engine(DATABASE_URL, **build_engine_kwargs(DATABASE_URL))

if DATABASE_URL.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """Yield a database session and ensure it is closed after the request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Import ORM models and create any missing database tables."""
    from app.models import (  # noqa: F401
        career_assistant,
        job_match,
        job_tracker,
        learning_roadmap,
        mock_interview,
        rate_limit,
        resume_analysis,
        skill_gap,
        user,
    )

    Base.metadata.create_all(bind=engine)


def check_database_connection() -> bool:
    """Run a lightweight query to verify that the configured database responds."""
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return True
