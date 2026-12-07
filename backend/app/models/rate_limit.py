"""SQLAlchemy model for lightweight shared rate-limiting buckets."""

from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, String

from app.database import Base


class RateLimitBucket(Base):
    """Fixed-window request counter persisted in SQLite or PostgreSQL."""

    __tablename__ = "rate_limit_buckets"

    bucket_key = Column(String(160), primary_key=True)
    request_count = Column(Integer, default=1, nullable=False)
    window_started_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
