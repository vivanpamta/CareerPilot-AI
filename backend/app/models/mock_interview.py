"""SQLAlchemy models for AI Mock Interviews, Questions, and Answers."""

from datetime import datetime, timezone
from sqlalchemy import JSON, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


class MockInterview(Base):
    """AI Mock Interview session owned by an authenticated user."""

    __tablename__ = "mock_interviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role = Column(String(200), nullable=False)
    interview_type = Column(String(50), nullable=False)
    difficulty = Column(String(30), nullable=False)
    total_questions = Column(Integer, nullable=False)
    answered_questions = Column(Integer, default=0, nullable=False)
    overall_score = Column(Integer, nullable=True)
    status = Column(String(30), default="in_progress", nullable=False)
    resume_analysis_id = Column(
        Integer,
        ForeignKey("resume_analyses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    job_description = Column(Text, nullable=True)
    final_report_json = Column(JSON, nullable=True)
    model_used = Column(String(100), nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    completed_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="mock_interviews")
    resume_analysis = relationship("ResumeAnalysis")
    questions = relationship(
        "InterviewQuestion",
        back_populates="interview",
        cascade="all, delete-orphan",
        order_by="InterviewQuestion.question_order, InterviewQuestion.id",
    )
    conversation_state = relationship(
        "InterviewConversationState",
        back_populates="interview",
        uselist=False,
        cascade="all, delete-orphan",
    )
    turn_metadata_items = relationship(
        "InterviewTurnMetadata",
        back_populates="interview",
        cascade="all, delete-orphan",
        order_by="InterviewTurnMetadata.id",
    )


class InterviewQuestion(Base):
    """Single dynamically generated question in a mock interview session."""

    __tablename__ = "interview_questions"

    id = Column(Integer, primary_key=True, index=True)
    interview_id = Column(
        Integer,
        ForeignKey("mock_interviews.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    question_order = Column(Integer, nullable=False)
    question_text = Column(Text, nullable=False)
    category = Column(String(80), nullable=False)
    difficulty = Column(String(30), nullable=False)
    optional_hint = Column(Text, nullable=True)
    evaluation_criteria_json = Column(JSON, nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    interview = relationship("MockInterview", back_populates="questions")
    answer = relationship(
        "InterviewAnswer",
        back_populates="question",
        uselist=False,
        cascade="all, delete-orphan",
    )
    turn_metadata = relationship(
        "InterviewTurnMetadata",
        foreign_keys="[InterviewTurnMetadata.question_id]",
        back_populates="question",
        uselist=False,
        cascade="all, delete-orphan",
    )


class InterviewAnswer(Base):
    """Candidate answer and AI evaluation for a single interview question."""

    __tablename__ = "interview_answers"

    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(
        Integer,
        ForeignKey("interview_questions.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    answer_text = Column(Text, nullable=False)
    component_scores_json = Column(JSON, nullable=False)
    overall_score = Column(Integer, nullable=False)
    feedback_json = Column(JSON, nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    question = relationship("InterviewQuestion", back_populates="answer")


class InterviewConversationState(Base):
    """Companion session-level state for conversational mock interviews."""

    __tablename__ = "interview_conversation_states"

    id = Column(Integer, primary_key=True, index=True)
    interview_id = Column(
        Integer,
        ForeignKey("mock_interviews.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    interaction_style = Column(String(30), default="standard", nullable=False)
    current_difficulty = Column(String(30), nullable=False)
    follow_up_streak = Column(Integer, default=0, nullable=False)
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

    interview = relationship("MockInterview", back_populates="conversation_state")


class InterviewTurnMetadata(Base):
    """Companion per-question metadata tracking turn type, parent link, and transition."""

    __tablename__ = "interview_turn_metadata"

    id = Column(Integer, primary_key=True, index=True)
    interview_id = Column(
        Integer,
        ForeignKey("mock_interviews.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    question_id = Column(
        Integer,
        ForeignKey("interview_questions.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    parent_question_id = Column(
        Integer,
        ForeignKey("interview_questions.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    turn_type = Column(String(40), default="primary", nullable=False)
    interviewer_transition = Column(Text, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    interview = relationship("MockInterview", back_populates="turn_metadata_items")
    question = relationship(
        "InterviewQuestion",
        foreign_keys=[question_id],
        back_populates="turn_metadata",
    )
    parent_question = relationship(
        "InterviewQuestion",
        foreign_keys=[parent_question_id],
    )
