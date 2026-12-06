"""SQLAlchemy JobMatch model."""

from datetime import datetime, timezone
from sqlalchemy import JSON, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


class JobMatch(Base):
    """Persisted AI job compatibility analysis for an authenticated user."""

    __tablename__ = "job_matches"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    resume_analysis_id = Column(
        Integer,
        ForeignKey("resume_analyses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    resume_filename = Column(String(255), nullable=False)
    job_title = Column(String(200), nullable=False)
    company_name = Column(String(200), nullable=True)
    job_description = Column(Text, nullable=False)
    overall_score = Column(Integer, nullable=False)
    component_scores = Column(JSON, nullable=False)
    analysis_json = Column(JSON, nullable=False)
    model_used = Column(String(100), nullable=False)
    created_at = Column(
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

    user = relationship("User", back_populates="job_matches")
    resume_analysis = relationship("ResumeAnalysis")
