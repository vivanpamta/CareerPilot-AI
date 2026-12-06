"""SQLAlchemy models for Job Discovery, Saved Jobs, Application Tracker, and Event History."""

from datetime import datetime, timezone
from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base

APPLICATION_STATUSES = (
    "saved",
    "applied",
    "screening",
    "interviewing",
    "offer",
    "rejected",
    "withdrawn",
)
APPLICATION_PRIORITIES = ("low", "medium", "high")


class DiscoveredJob(Base):
    """Cached external or curated job listing prepared for future job discovery."""

    __tablename__ = "discovered_jobs"
    __table_args__ = (
        UniqueConstraint(
            "external_source",
            "external_job_id",
            name="uq_discovered_jobs_source_external_id",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    external_source = Column(String(40), nullable=False, index=True)
    external_job_id = Column(String(120), nullable=True, index=True)
    title = Column(String(200), nullable=False, index=True)
    company_name = Column(String(200), nullable=False, index=True)
    location = Column(String(160), nullable=True)
    work_mode = Column(String(30), nullable=True, index=True)
    job_type = Column(String(40), nullable=True, index=True)
    experience_level = Column(String(40), nullable=True, index=True)
    description = Column(Text, nullable=False)
    apply_url = Column(String(500), nullable=True)
    tags_json = Column(JSON, default=list, nullable=False)
    salary_text = Column(String(120), nullable=True)
    posted_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    fetched_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    is_active = Column(Boolean, default=True, nullable=False, index=True)


class JobApplication(Base):
    """User-owned saved job bookmark and application pipeline entry."""

    __tablename__ = "job_applications"
    __table_args__ = (
        Index("ix_job_applications_user_status", "user_id", "status"),
        Index("ix_job_applications_user_deadline", "user_id", "deadline_at"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    discovered_job_id = Column(
        Integer,
        ForeignKey("discovered_jobs.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    resume_analysis_id = Column(
        Integer,
        ForeignKey("resume_analyses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    job_match_id = Column(
        Integer,
        ForeignKey("job_matches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    mock_interview_id = Column(
        Integer,
        ForeignKey("mock_interviews.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    job_title = Column(String(200), nullable=False)
    company_name = Column(String(200), nullable=False)
    location = Column(String(160), nullable=True)
    work_mode = Column(String(30), nullable=True)
    job_url = Column(String(500), nullable=True)
    job_description = Column(Text, nullable=True)
    status = Column(String(30), default="saved", nullable=False, index=True)
    priority = Column(String(20), default="medium", nullable=False, index=True)
    salary_range = Column(String(120), nullable=True)
    source = Column(String(50), default="manual", nullable=True)
    deadline_at = Column(DateTime(timezone=True), nullable=True, index=True)
    applied_at = Column(DateTime(timezone=True), nullable=True)
    follow_up_at = Column(DateTime(timezone=True), nullable=True, index=True)
    notes = Column(Text, nullable=True)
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

    user = relationship("User", back_populates="job_applications")
    discovered_job = relationship("DiscoveredJob")
    resume_analysis = relationship("ResumeAnalysis")
    job_match = relationship("JobMatch")
    mock_interview = relationship("MockInterview")
    events = relationship(
        "JobApplicationEvent",
        back_populates="application",
        cascade="all, delete-orphan",
        order_by="JobApplicationEvent.created_at, JobApplicationEvent.id",
    )


class JobApplicationEvent(Base):
    """Append-only chronological audit history event for a job application."""

    __tablename__ = "job_application_events"

    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(
        Integer,
        ForeignKey("job_applications.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    event_type = Column(String(40), nullable=False, index=True)
    from_status = Column(String(30), nullable=True)
    to_status = Column(String(30), nullable=True)
    note = Column(Text, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    application = relationship("JobApplication", back_populates="events")
