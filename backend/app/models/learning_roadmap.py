"""SQLAlchemy LearningRoadmap and RoadmapItem models."""

from datetime import datetime, timezone
from sqlalchemy import JSON, Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


class LearningRoadmap(Base):
    """Personalized staged learning roadmap owned by an authenticated user."""

    __tablename__ = "learning_roadmaps"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    skill_gap_analysis_id = Column(
        Integer,
        ForeignKey("skill_gap_analyses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    resume_analysis_id = Column(
        Integer,
        ForeignKey("resume_analyses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    target_role = Column(String(200), nullable=False)
    title = Column(String(255), nullable=False)
    summary = Column(Text, nullable=False)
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

    user = relationship("User", back_populates="learning_roadmaps")
    skill_gap_analysis = relationship("SkillGapAnalysis")
    resume_analysis = relationship("ResumeAnalysis")
    items = relationship(
        "RoadmapItem",
        back_populates="roadmap",
        cascade="all, delete-orphan",
        order_by="RoadmapItem.stage_order, RoadmapItem.item_order, RoadmapItem.id",
    )


class RoadmapItem(Base):
    """Individual trackable learning task inside a staged roadmap."""

    __tablename__ = "roadmap_items"

    id = Column(Integer, primary_key=True, index=True)
    roadmap_id = Column(
        Integer,
        ForeignKey("learning_roadmaps.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    stage_order = Column(Integer, nullable=False)
    stage_name = Column(String(100), nullable=False)
    item_order = Column(Integer, nullable=False)
    skill_name = Column(String(200), nullable=False)
    why_important = Column(Text, nullable=False)
    priority = Column(String(20), nullable=False)
    estimated_duration = Column(String(80), nullable=False)
    practical_exercises = Column(JSON, nullable=False)
    project_suggestions = Column(JSON, nullable=False)
    is_completed = Column(Boolean, default=False, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)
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

    roadmap = relationship("LearningRoadmap", back_populates="items")
