"""Pydantic schemas for Job Application Tracker and Event History."""

from datetime import datetime, timezone
from typing import Literal
from urllib.parse import urlparse
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ApplicationStatus = Literal[
    "saved",
    "applied",
    "screening",
    "interviewing",
    "offer",
    "rejected",
    "withdrawn",
]
ApplicationPriority = Literal["low", "medium", "high"]
ApplicationWorkMode = Literal["remote", "hybrid", "onsite"]
ApplicationSortBy = Literal["updated_at", "created_at", "deadline_at"]
ApplicationSortOrder = Literal["asc", "desc"]


def _clean_optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _validate_http_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if any(ch.isspace() for ch in cleaned):
        raise ValueError("Job URL must not contain spaces.")
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
        raise ValueError("Job URL must be a valid http:// or https:// URL.")
    return cleaned


def _validate_utc_datetime(value: datetime | None, field_label: str) -> datetime | None:
    if value is None:
        return None
    if value.year < 2000 or value.year > 2100:
        raise ValueError(f"{field_label} year must be between 2000 and 2100.")
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class JobApplicationCreateRequest(BaseModel):
    """Input payload for saving a job or creating a tracked application."""

    job_title: str | None = Field(default=None, max_length=200)
    company_name: str | None = Field(default=None, max_length=200)
    location: str | None = Field(default=None, max_length=160)
    work_mode: ApplicationWorkMode | None = None
    job_url: str | None = Field(default=None, max_length=500)
    job_description: str | None = Field(default=None, max_length=20000)
    status: ApplicationStatus = "saved"
    priority: ApplicationPriority = "medium"
    salary_range: str | None = Field(default=None, max_length=120)
    source: str | None = Field(default="manual", max_length=50)
    deadline_at: datetime | None = None
    applied_at: datetime | None = None
    follow_up_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=10000)
    discovered_job_id: int | None = Field(default=None, gt=0)
    resume_analysis_id: int | None = Field(default=None, gt=0)
    job_match_id: int | None = Field(default=None, gt=0)
    mock_interview_id: int | None = Field(default=None, gt=0)

    @field_validator(
        "job_title",
        "company_name",
        "location",
        "job_description",
        "salary_range",
        "source",
        "notes",
    )
    @classmethod
    def clean_strings(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @field_validator("job_url")
    @classmethod
    def validate_url(cls, value: str | None) -> str | None:
        return _validate_http_url(value)

    @field_validator("deadline_at")
    @classmethod
    def validate_deadline(cls, value: datetime | None) -> datetime | None:
        return _validate_utc_datetime(value, "Deadline date")

    @field_validator("applied_at")
    @classmethod
    def validate_applied(cls, value: datetime | None) -> datetime | None:
        return _validate_utc_datetime(value, "Applied date")

    @field_validator("follow_up_at")
    @classmethod
    def validate_follow_up(cls, value: datetime | None) -> datetime | None:
        return _validate_utc_datetime(value, "Follow-up date")

    @model_validator(mode="after")
    def validate_cross_fields(self) -> "JobApplicationCreateRequest":
        if self.discovered_job_id is None:
            if not self.job_title or len(self.job_title) < 2:
                raise ValueError(
                    "Job title is required and must be at least 2 characters."
                )
            if not self.company_name or len(self.company_name) < 1:
                raise ValueError("Company name is required.")
        if (
            self.applied_at is not None
            and self.follow_up_at is not None
            and self.follow_up_at.date() < self.applied_at.date()
        ):
            raise ValueError(
                "Follow-up date cannot be earlier than the applied date."
            )
        return self


class JobApplicationUpdateRequest(BaseModel):
    """Partial update payload for a tracked job application."""

    job_title: str | None = Field(default=None, max_length=200)
    company_name: str | None = Field(default=None, max_length=200)
    location: str | None = Field(default=None, max_length=160)
    work_mode: ApplicationWorkMode | None = None
    job_url: str | None = Field(default=None, max_length=500)
    job_description: str | None = Field(default=None, max_length=20000)
    status: ApplicationStatus | None = None
    priority: ApplicationPriority | None = None
    salary_range: str | None = Field(default=None, max_length=120)
    source: str | None = Field(default=None, max_length=50)
    deadline_at: datetime | None = None
    applied_at: datetime | None = None
    follow_up_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=10000)
    resume_analysis_id: int | None = Field(default=None, gt=0)
    job_match_id: int | None = Field(default=None, gt=0)
    mock_interview_id: int | None = Field(default=None, gt=0)
    status_note: str | None = Field(default=None, max_length=500)

    @field_validator(
        "job_title",
        "company_name",
        "location",
        "job_description",
        "salary_range",
        "source",
        "notes",
        "status_note",
    )
    @classmethod
    def clean_strings(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @field_validator("job_title")
    @classmethod
    def validate_title_len(cls, value: str | None) -> str | None:
        if value is not None and len(value) < 2:
            raise ValueError("Job title must be at least 2 characters long.")
        return value

    @field_validator("job_url")
    @classmethod
    def validate_url(cls, value: str | None) -> str | None:
        return _validate_http_url(value)

    @field_validator("deadline_at")
    @classmethod
    def validate_deadline(cls, value: datetime | None) -> datetime | None:
        return _validate_utc_datetime(value, "Deadline date")

    @field_validator("applied_at")
    @classmethod
    def validate_applied(cls, value: datetime | None) -> datetime | None:
        return _validate_utc_datetime(value, "Applied date")

    @field_validator("follow_up_at")
    @classmethod
    def validate_follow_up(cls, value: datetime | None) -> datetime | None:
        return _validate_utc_datetime(value, "Follow-up date")


class JobApplicationEventResponse(BaseModel):
    """Append-only event log entry returned in application detail history."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    event_type: str
    from_status: str | None
    to_status: str | None
    note: str | None
    created_at: datetime


class JobApplicationSummaryResponse(BaseModel):
    """Summary entry for saved jobs and application pipeline listings."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    discovered_job_id: int | None
    resume_analysis_id: int | None
    job_match_id: int | None
    mock_interview_id: int | None
    job_title: str
    company_name: str
    location: str | None
    work_mode: str | None
    job_url: str | None
    status: ApplicationStatus
    priority: ApplicationPriority
    salary_range: str | None
    source: str | None
    deadline_at: datetime | None
    applied_at: datetime | None
    follow_up_at: datetime | None
    notes: str | None
    is_overdue: bool = False
    days_until_deadline: int | None = None
    created_at: datetime
    updated_at: datetime


class JobApplicationDetailResponse(JobApplicationSummaryResponse):
    """Detailed application record including description and chronological event log."""

    job_description: str | None
    events: list[JobApplicationEventResponse] = Field(default_factory=list)


class JobApplicationAnalyticsResponse(BaseModel):
    """Deterministic pipeline counts, deadlines, reminders, and recent activity."""

    total_applications: int
    saved_count: int
    applied_count: int
    screening_count: int
    interviewing_count: int
    offer_count: int
    rejected_count: int
    withdrawn_count: int
    active_pipeline_count: int
    upcoming_deadlines_7d: int
    overdue_deadlines_count: int
    follow_ups_due_count: int
    total_events_count: int
    applications_last_7d: int
    status_transitions_last_7d: int


class DeleteJobApplicationResponse(BaseModel):
    """Confirmation payload after deleting a tracked application."""

    message: str
    id: int
