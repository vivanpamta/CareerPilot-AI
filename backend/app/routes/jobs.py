"""Job Matching API route handlers."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.job_match import JobMatch
from app.models.user import User
from app.schemas.jobs import (
    DeleteJobMatchResponse,
    JobMatchDetailResponse,
    JobMatchRequest,
    JobMatchSummaryResponse,
)
from app.services.auth_service import get_current_user
from app.services.job_match_service import run_job_match, to_job_match_detail

router = APIRouter(prefix="/jobs", tags=["Job Matching"])


@router.post(
    "/match",
    response_model=JobMatchDetailResponse,
    status_code=status.HTTP_201_CREATED,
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
