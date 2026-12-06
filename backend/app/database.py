"""Database engine, session, and initialization helpers."""

from collections.abc import Generator
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.config import settings

connect_args = (
    {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
)

engine = create_engine(settings.database_url, connect_args=connect_args)

if settings.database_url.startswith("sqlite"):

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
        resume_analysis,
        skill_gap,
        user,
    )

    Base.metadata.create_all(bind=engine)


def check_database_connection() -> bool:
    """Run a lightweight query to verify that the SQLite database responds."""
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return True
