"""SQLAlchemy SkillGapAnalysis model."""

from datetime import datetime, timezone
from sqlalchemy import JSON, Boolean, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base


class SkillGapAnalysis(Base):
    """Persisted AI skill gap evaluation against a target job role."""

    __tablename__ = "skill_gap_analyses"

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
    target_role = Column(String(200), nullable=False)
    is_custom_role = Column(Boolean, default=False, nullable=False)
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

    user = relationship("User", back_populates="skill_gap_analyses")
    resume_analysis = relationship("ResumeAnalysis")
