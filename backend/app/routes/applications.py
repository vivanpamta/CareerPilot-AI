"""Job Application Tracker API route handlers."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.applications import (
    ApplicationSortBy,
    ApplicationSortOrder,
    ApplicationStatus,
    DeleteJobApplicationResponse,
    JobApplicationAnalyticsResponse,
    JobApplicationCreateRequest,
    JobApplicationDetailResponse,
    JobApplicationSummaryResponse,
    JobApplicationUpdateRequest,
)
from app.services.application_service import (
    compute_application_analytics,
    create_job_application,
    delete_job_application,
    get_job_application_detail,
    list_job_applications,
    to_application_detail,
    update_job_application,
)
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/applications", tags=["Job Application Tracker"])


@router.post(
    "",
    response_model=JobApplicationDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_application(
    payload: JobApplicationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobApplicationDetailResponse:
    """Save a job or create a tracked application with an initial activity event."""
    record = create_job_application(db, current_user.id, payload)
    return to_application_detail(record)


@router.get("/analytics", response_model=JobApplicationAnalyticsResponse)
def get_application_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobApplicationAnalyticsResponse:
    """Return pipeline counts, upcoming/overdue deadlines, follow-ups, and activity metrics."""
    return compute_application_analytics(db, current_user.id)


@router.get("", response_model=list[JobApplicationSummaryResponse])
def list_applications(
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None, max_length=120),
    upcoming_days: int | None = Query(default=None, ge=0, le=90),
    sort_by: ApplicationSortBy = Query(default="updated_at"),
    sort_order: ApplicationSortOrder = Query(default="desc"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[JobApplicationSummaryResponse]:
    """List saved and tracked applications for the authenticated user."""
    return list_job_applications(
        db,
        current_user.id,
        status_filter=status_filter,
        q=q,
        upcoming_days=upcoming_days,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/{application_id}", response_model=JobApplicationDetailResponse)
def get_application(
    application_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobApplicationDetailResponse:
    """Return a single application and its append-only chronological event history."""
    return get_job_application_detail(db, current_user.id, application_id)


@router.patch("/{application_id}", response_model=JobApplicationDetailResponse)
def patch_application(
    application_id: int,
    payload: JobApplicationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobApplicationDetailResponse:
    """Update an application and append activity events for tracked changes."""
    return update_job_application(db, current_user.id, application_id, payload)


@router.delete("/{application_id}", response_model=DeleteJobApplicationResponse)
def remove_application(
    application_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeleteJobApplicationResponse:
    """Delete an application belonging to the authenticated user."""
    delete_job_application(db, current_user.id, application_id)
    return DeleteJobApplicationResponse(
        message="Job application deleted successfully.",
        id=application_id,
    )
