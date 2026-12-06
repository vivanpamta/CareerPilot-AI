"""SQLAlchemy User model."""

from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base


class User(Base):
    """Registered CareerPilot AI user account."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    resume_analyses = relationship(
        "ResumeAnalysis",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    job_matches = relationship(
        "JobMatch",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    skill_gap_analyses = relationship(
        "SkillGapAnalysis",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    learning_roadmaps = relationship(
        "LearningRoadmap",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    mock_interviews = relationship(
        "MockInterview",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    career_recommendations = relationship(
        "CareerRecommendation",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    career_conversations = relationship(
        "CareerConversation",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    career_action_plans = relationship(
        "CareerActionPlan",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    job_applications = relationship(
        "JobApplication",
        back_populates="user",
        cascade="all, delete-orphan",
    )
