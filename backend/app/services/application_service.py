"""Business logic, ownership checks, event logging, and analytics for Job Application Tracker."""

from datetime import datetime, timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.models.job_match import JobMatch
from app.models.job_tracker import (
    DiscoveredJob,
    JobApplication,
    JobApplicationEvent,
)
from app.models.mock_interview import MockInterview
from app.models.resume_analysis import ResumeAnalysis
from app.schemas.applications import (
    ApplicationSortBy,
    ApplicationSortOrder,
    ApplicationStatus,
    JobApplicationAnalyticsResponse,
    JobApplicationCreateRequest,
    JobApplicationDetailResponse,
    JobApplicationEventResponse,
    JobApplicationSummaryResponse,
    JobApplicationUpdateRequest,
)

TERMINAL_APPLICATION_STATUSES = frozenset({"offer", "rejected", "withdrawn"})
APPLIED_PROGRESSION_STATUSES = frozenset(
    {"applied", "screening", "interviewing", "offer"}
)


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _compute_deadline_metrics(
    *,
    deadline_at: datetime | None,
    app_status: str,
    now_utc: datetime,
) -> tuple[bool, int | None]:
    deadline_utc = _as_utc(deadline_at)
    if deadline_utc is None:
        return False, None

    days_until = (deadline_utc.date() - now_utc.date()).days
    is_overdue = (
        app_status not in TERMINAL_APPLICATION_STATUSES and deadline_utc < now_utc
    )
    return is_overdue, days_until


def _validate_owned_links(
    db: Session,
    user_id: int,
    *,
    resume_analysis_id: int | None = None,
    job_match_id: int | None = None,
    mock_interview_id: int | None = None,
    discovered_job_id: int | None = None,
) -> DiscoveredJob | None:
    """Validate ownership of user-linked resources before persisting or updating."""
    discovered_job: DiscoveredJob | None = None
    if discovered_job_id is not None:
        discovered_job = (
            db.query(DiscoveredJob)
            .filter(DiscoveredJob.id == discovered_job_id)
            .first()
        )
        if discovered_job is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected job listing was not found.",
            )

    if resume_analysis_id is not None:
        resume = (
            db.query(ResumeAnalysis)
            .filter(
                ResumeAnalysis.id == resume_analysis_id,
                ResumeAnalysis.user_id == user_id,
            )
            .first()
        )
        if resume is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected resume analysis was not found.",
            )

    if job_match_id is not None:
        match_row = (
            db.query(JobMatch)
            .filter(
                JobMatch.id == job_match_id,
                JobMatch.user_id == user_id,
            )
            .first()
        )
        if match_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected job match record was not found.",
            )

    if mock_interview_id is not None:
        interview = (
            db.query(MockInterview)
            .filter(
                MockInterview.id == mock_interview_id,
                MockInterview.user_id == user_id,
            )
            .first()
        )
        if interview is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected mock interview session was not found.",
            )

    return discovered_job


def _get_owned_application(
    db: Session,
    user_id: int,
    application_id: int,
    *,
    with_events: bool = False,
) -> JobApplication:
    query = db.query(JobApplication)
    if with_events:
        query = query.options(selectinload(JobApplication.events))
    record = query.filter(
        JobApplication.id == application_id,
        JobApplication.user_id == user_id,
    ).first()
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job application record not found.",
        )
    return record


def _escape_like_query(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def to_application_summary(
    record: JobApplication,
    *,
    now_utc: datetime | None = None,
) -> JobApplicationSummaryResponse:
    """Serialize JobApplication into summary response with computed deadline metrics."""
    ref_now = now_utc or datetime.now(timezone.utc)
    is_overdue, days_until = _compute_deadline_metrics(
        deadline_at=record.deadline_at,
        app_status=record.status,
        now_utc=ref_now,
    )
    return JobApplicationSummaryResponse(
        id=record.id,
        discovered_job_id=record.discovered_job_id,
        resume_analysis_id=record.resume_analysis_id,
        job_match_id=record.job_match_id,
        mock_interview_id=record.mock_interview_id,
        job_title=record.job_title,
        company_name=record.company_name,
        location=record.location,
        work_mode=record.work_mode,
        job_url=record.job_url,
        status=record.status,
        priority=record.priority,
        salary_range=record.salary_range,
        source=record.source,
        deadline_at=record.deadline_at,
        applied_at=record.applied_at,
        follow_up_at=record.follow_up_at,
        notes=record.notes,
        is_overdue=is_overdue,
        days_until_deadline=days_until,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def to_application_detail(
    record: JobApplication,
    *,
    now_utc: datetime | None = None,
) -> JobApplicationDetailResponse:
    """Serialize JobApplication with job description and chronological event log."""
    summary = to_application_summary(record, now_utc=now_utc)
    ordered_events = sorted(
        record.events,
        key=lambda ev: (_as_utc(ev.created_at) or datetime.min.replace(tzinfo=timezone.utc), ev.id),
    )
    return JobApplicationDetailResponse(
        **summary.model_dump(),
        job_description=record.job_description,
        events=[JobApplicationEventResponse.model_validate(ev) for ev in ordered_events],
    )


def create_job_application(
    db: Session,
    user_id: int,
    payload: JobApplicationCreateRequest,
) -> JobApplication:
    """Create a saved job or tracked application with an initial append-only event."""
    discovered_job = _validate_owned_links(
        db,
        user_id,
        resume_analysis_id=payload.resume_analysis_id,
        job_match_id=payload.job_match_id,
        mock_interview_id=payload.mock_interview_id,
        discovered_job_id=payload.discovered_job_id,
    )

    job_title = payload.job_title or (discovered_job.title if discovered_job else "")
    company_name = payload.company_name or (
        discovered_job.company_name if discovered_job else ""
    )
    if len(job_title.strip()) < 2 or not company_name.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Job title and company name are required.",
        )

    now_utc = datetime.now(timezone.utc)
    applied_at = payload.applied_at
    if applied_at is None and payload.status in APPLIED_PROGRESSION_STATUSES:
        applied_at = now_utc

    follow_up_at = payload.follow_up_at
    if (
        applied_at is not None
        and follow_up_at is not None
        and _as_utc(follow_up_at).date() < _as_utc(applied_at).date()
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Follow-up date cannot be earlier than the applied date.",
        )

    record = JobApplication(
        user_id=user_id,
        discovered_job_id=payload.discovered_job_id,
        resume_analysis_id=payload.resume_analysis_id,
        job_match_id=payload.job_match_id,
        mock_interview_id=payload.mock_interview_id,
        job_title=job_title.strip(),
        company_name=company_name.strip(),
        location=payload.location or (discovered_job.location if discovered_job else None),
        work_mode=payload.work_mode or (discovered_job.work_mode if discovered_job else None),
        job_url=payload.job_url or (discovered_job.apply_url if discovered_job else None),
        job_description=payload.job_description
        or (discovered_job.description if discovered_job else None),
        status=payload.status,
        priority=payload.priority,
        salary_range=payload.salary_range
        or (discovered_job.salary_text if discovered_job else None),
        source=payload.source
        or (discovered_job.external_source if discovered_job else "manual"),
        deadline_at=payload.deadline_at,
        applied_at=applied_at,
        follow_up_at=follow_up_at,
        notes=payload.notes,
    )
    db.add(record)
    db.flush()

    initial_event_type = "saved" if payload.status == "saved" else "created"
    initial_note = (
        "Job saved to tracker."
        if payload.status == "saved"
        else f"Application created with status '{payload.status}'."
    )
    db.add(
        JobApplicationEvent(
            application_id=record.id,
            user_id=user_id,
            event_type=initial_event_type,
            from_status=None,
            to_status=payload.status,
            note=initial_note,
        )
    )
    db.commit()
    return _get_owned_application(db, user_id, record.id, with_events=True)


def list_job_applications(
    db: Session,
    user_id: int,
    *,
    status_filter: ApplicationStatus | None = None,
    q: str | None = None,
    upcoming_days: int | None = None,
    sort_by: ApplicationSortBy = "updated_at",
    sort_order: ApplicationSortOrder = "desc",
) -> list[JobApplicationSummaryResponse]:
    """List authenticated user's applications with filtering, search, and sorting."""
    query = db.query(JobApplication).filter(JobApplication.user_id == user_id)

    if status_filter is not None:
        query = query.filter(JobApplication.status == status_filter)

    cleaned_q = (q or "").strip()
    if cleaned_q:
        pattern = f"%{_escape_like_query(cleaned_q)}%"
        query = query.filter(
            JobApplication.job_title.ilike(pattern, escape="\\")
            | JobApplication.company_name.ilike(pattern, escape="\\")
        )

    now_utc = datetime.now(timezone.utc)
    if upcoming_days is not None:
        window_end = now_utc + timedelta(days=upcoming_days)
        query = query.filter(
            JobApplication.deadline_at.isnot(None),
            JobApplication.status.notin_(TERMINAL_APPLICATION_STATUSES),
            JobApplication.deadline_at >= now_utc,
            JobApplication.deadline_at <= window_end,
        )

    sort_col = {
        "updated_at": JobApplication.updated_at,
        "created_at": JobApplication.created_at,
        "deadline_at": JobApplication.deadline_at,
    }[sort_by]

    if sort_by == "deadline_at":
        if sort_order == "asc":
            query = query.order_by(sort_col.is_(None), sort_col.asc(), JobApplication.id.desc())
        else:
            query = query.order_by(sort_col.is_(None), sort_col.desc(), JobApplication.id.desc())
    else:
        ordered = sort_col.asc() if sort_order == "asc" else sort_col.desc()
        query = query.order_by(ordered, JobApplication.id.desc())

    records = query.all()
    return [to_application_summary(item, now_utc=now_utc) for item in records]


def get_job_application_detail(
    db: Session,
    user_id: int,
    application_id: int,
) -> JobApplicationDetailResponse:
    """Return owned application details and chronological activity events."""
    record = _get_owned_application(db, user_id, application_id, with_events=True)
    return to_application_detail(record)


def update_job_application(
    db: Session,
    user_id: int,
    application_id: int,
    payload: JobApplicationUpdateRequest,
) -> JobApplicationDetailResponse:
    """Partially update an application and append audit events for key mutations."""
    record = _get_owned_application(db, user_id, application_id, with_events=True)
    fields_set = payload.model_fields_set

    _validate_owned_links(
        db,
        user_id,
        resume_analysis_id=payload.resume_analysis_id if "resume_analysis_id" in fields_set else None,
        job_match_id=payload.job_match_id if "job_match_id" in fields_set else None,
        mock_interview_id=payload.mock_interview_id if "mock_interview_id" in fields_set else None,
    )

    if "job_title" in fields_set:
        if not payload.job_title or len(payload.job_title) < 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Job title cannot be blank.",
            )
        record.job_title = payload.job_title

    if "company_name" in fields_set:
        if not payload.company_name:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Company name cannot be blank.",
            )
        record.company_name = payload.company_name

    for simple_field in (
        "location",
        "work_mode",
        "job_url",
        "job_description",
        "priority",
        "salary_range",
        "source",
        "resume_analysis_id",
        "job_match_id",
        "mock_interview_id",
    ):
        if simple_field in fields_set:
            val = getattr(payload, simple_field)
            if simple_field == "priority" and val is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Priority cannot be null.",
                )
            setattr(record, simple_field, val)

    previous_status = record.status
    status_changed = False
    if "status" in fields_set:
        if payload.status is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Status cannot be null.",
            )
        if payload.status != record.status:
            status_changed = True
            record.status = payload.status

    now_utc = datetime.now(timezone.utc)
    if "applied_at" in fields_set:
        record.applied_at = payload.applied_at
    elif (
        status_changed
        and record.applied_at is None
        and record.status in APPLIED_PROGRESSION_STATUSES
    ):
        record.applied_at = now_utc

    deadline_changed = False
    if "deadline_at" in fields_set:
        if _as_utc(payload.deadline_at) != _as_utc(record.deadline_at):
            deadline_changed = True
        record.deadline_at = payload.deadline_at

    follow_up_changed = False
    if "follow_up_at" in fields_set:
        if _as_utc(payload.follow_up_at) != _as_utc(record.follow_up_at):
            follow_up_changed = True
        record.follow_up_at = payload.follow_up_at

    if (
        record.applied_at is not None
        and record.follow_up_at is not None
        and _as_utc(record.follow_up_at).date() < _as_utc(record.applied_at).date()
    ):
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Follow-up date cannot be earlier than the applied date.",
        )

    notes_changed = False
    if "notes" in fields_set and payload.notes != record.notes:
        notes_changed = True
        record.notes = payload.notes

    record.updated_at = now_utc

    if status_changed:
        db.add(
            JobApplicationEvent(
                application_id=record.id,
                user_id=user_id,
                event_type="status_changed",
                from_status=previous_status,
                to_status=record.status,
                note=payload.status_note or f"Status moved from '{previous_status}' to '{record.status}'.",
            )
        )
    if deadline_changed:
        deadline_label = (
            _as_utc(record.deadline_at).strftime("%Y-%m-%d")
            if record.deadline_at is not None
            else "cleared"
        )
        db.add(
            JobApplicationEvent(
                application_id=record.id,
                user_id=user_id,
                event_type="deadline_updated",
                from_status=record.status,
                to_status=record.status,
                note=f"Application deadline updated ({deadline_label}).",
            )
        )
    if follow_up_changed:
        follow_up_label = (
            _as_utc(record.follow_up_at).strftime("%Y-%m-%d")
            if record.follow_up_at is not None
            else "cleared"
        )
        db.add(
            JobApplicationEvent(
                application_id=record.id,
                user_id=user_id,
                event_type="follow_up_updated",
                from_status=record.status,
                to_status=record.status,
                note=f"Follow-up date updated ({follow_up_label}).",
            )
        )
    if notes_changed:
        db.add(
            JobApplicationEvent(
                application_id=record.id,
                user_id=user_id,
                event_type="note_updated",
                from_status=record.status,
                to_status=record.status,
                note="Application notes updated.",
            )
        )

    db.commit()
    refreshed = _get_owned_application(db, user_id, record.id, with_events=True)
    return to_application_detail(refreshed, now_utc=now_utc)


def delete_job_application(
    db: Session,
    user_id: int,
    application_id: int,
) -> None:
    """Delete an owned application record and cascade its event history."""
    record = _get_owned_application(db, user_id, application_id)
    db.delete(record)
    db.commit()


def compute_application_analytics(
    db: Session,
    user_id: int,
) -> JobApplicationAnalyticsResponse:
    """Compute deterministic pipeline metrics, deadline counts, and recent activity."""
    records = (
        db.query(JobApplication)
        .filter(JobApplication.user_id == user_id)
        .all()
    )
    events = (
        db.query(JobApplicationEvent)
        .filter(JobApplicationEvent.user_id == user_id)
        .all()
    )

    counts = {
        "saved": 0,
        "applied": 0,
        "screening": 0,
        "interviewing": 0,
        "offer": 0,
        "rejected": 0,
        "withdrawn": 0,
    }

    now_utc = datetime.now(timezone.utc)
    cutoff_7d_past = now_utc - timedelta(days=7)
    cutoff_7d_future = now_utc + timedelta(days=7)

    upcoming_7d = 0
    overdue_count = 0
    follow_ups_due = 0
    apps_last_7d = 0

    for item in records:
        if item.status in counts:
            counts[item.status] += 1

        created_utc = _as_utc(item.created_at)
        if created_utc is not None and created_utc >= cutoff_7d_past:
            apps_last_7d += 1

        if item.status not in TERMINAL_APPLICATION_STATUSES:
            deadline_utc = _as_utc(item.deadline_at)
            if deadline_utc is not None:
                if deadline_utc < now_utc:
                    overdue_count += 1
                elif deadline_utc <= cutoff_7d_future:
                    upcoming_7d += 1

            follow_up_utc = _as_utc(item.follow_up_at)
            if follow_up_utc is not None and follow_up_utc <= now_utc:
                follow_ups_due += 1

    transitions_last_7d = sum(
        1
        for ev in events
        if ev.event_type == "status_changed"
        and (_as_utc(ev.created_at) or datetime.min.replace(tzinfo=timezone.utc)) >= cutoff_7d_past
    )

    return JobApplicationAnalyticsResponse(
        total_applications=len(records),
        saved_count=counts["saved"],
        applied_count=counts["applied"],
        screening_count=counts["screening"],
        interviewing_count=counts["interviewing"],
        offer_count=counts["offer"],
        rejected_count=counts["rejected"],
        withdrawn_count=counts["withdrawn"],
        active_pipeline_count=(
            counts["applied"] + counts["screening"] + counts["interviewing"]
        ),
        upcoming_deadlines_7d=upcoming_7d,
        overdue_deadlines_count=overdue_count,
        follow_ups_due_count=follow_ups_due,
        total_events_count=len(events),
        applications_last_7d=apps_last_7d,
        status_transitions_last_7d=transitions_last_7d,
    )
