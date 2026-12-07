"""Job Matching API route handlers."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.job_match import JobMatch
from app.models.user import User
from app.schemas.jobs import (
    DeleteJobMatchResponse,
    DiscoveredJobDetailResponse,
    DiscoveredJobsListResponse,
    JobDiscoverySyncResponse,
    JobMatchDetailResponse,
    JobMatchRequest,
    JobMatchSummaryResponse,
)
from app.services.auth_service import get_current_user
from app.services.job_discovery_service import (
    discover_jobs,
    get_discovered_job_detail,
    sync_job_providers,
)
from app.services.job_match_service import run_job_match, to_job_match_detail
from app.services.rate_limit_service import limit_ai_requests

router = APIRouter(prefix="/jobs", tags=["Job Matching"])


@router.post(
    "/match",
    response_model=JobMatchDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_ai_requests)],
)
def match_job(
    payload: JobMatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobMatchDetailResponse:
    """Compare a saved resume against a job description using weighted rubric scoring."""
    record = run_job_match(db, current_user.id, payload)
    return to_job_match_detail(record)


@router.get("/history", response_model=list[JobMatchSummaryResponse])
def get_job_match_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[JobMatchSummaryResponse]:
    """Return all saved job matches belonging to the authenticated user."""
    records = (
        db.query(JobMatch)
        .filter(JobMatch.user_id == current_user.id)
        .order_by(JobMatch.created_at.desc(), JobMatch.id.desc())
        .all()
    )
    return [JobMatchSummaryResponse.model_validate(item) for item in records]


@router.get("/discover", response_model=DiscoveredJobsListResponse)
def get_discovered_jobs(
    q: str | None = Query(default=None, max_length=120),
    location: str | None = Query(default=None, max_length=120),
    work_mode: str | None = Query(default=None, max_length=30),
    job_type: str | None = Query(default=None, max_length=40),
    experience_level: str | None = Query(default=None, max_length=40),
    source: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DiscoveredJobsListResponse:
    """Search, filter, and paginate cached job discovery listings without calling Gemini."""
    return discover_jobs(
        db,
        current_user.id,
        q=q,
        location=location,
        work_mode=work_mode,
        job_type=job_type,
        experience_level=experience_level,
        source=source,
        limit=limit,
        offset=offset,
    )


@router.post("/discover/sync", response_model=JobDiscoverySyncResponse)
def refresh_discovered_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobDiscoverySyncResponse:
    """Trigger a cooldown-protected refresh of configured discovery providers."""
    _ = current_user
    return sync_job_providers(db)


@router.get("/discover/{discovered_job_id}", response_model=DiscoveredJobDetailResponse)
def get_discovered_job(
    discovered_job_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DiscoveredJobDetailResponse:
    """Return full plain-text details for a single discovered job listing."""
    return get_discovered_job_detail(db, current_user.id, discovered_job_id)


@router.get("/{match_id}", response_model=JobMatchDetailResponse)
def get_job_match(
    match_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobMatchDetailResponse:
    """Return a single job match record belonging to the authenticated user."""
    record = (
        db.query(JobMatch)
        .filter(JobMatch.id == match_id, JobMatch.user_id == current_user.id)
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job match record not found.",
        )
    return to_job_match_detail(record)


@router.delete("/{match_id}", response_model=DeleteJobMatchResponse)
def delete_job_match(
    match_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeleteJobMatchResponse:
    """Delete a job match record belonging to the authenticated user."""
    record = (
        db.query(JobMatch)
        .filter(JobMatch.id == match_id, JobMatch.user_id == current_user.id)
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job match record not found.",
        )
    db.delete(record)
    db.commit()
    return DeleteJobMatchResponse(
        message="Job match deleted successfully.",
        id=match_id,
    )
