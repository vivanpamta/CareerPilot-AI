"""AI Mock Interview API route handlers."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models.mock_interview import MockInterview
from app.models.user import User
from app.schemas.interviews import (
    DeleteInterviewResponse,
    InterviewAnswerSubmitRequest,
    InterviewAnswerSubmitResponse,
    InterviewDetailResponse,
    InterviewStartRequest,
    InterviewSummaryResponse,
)
from app.services.auth_service import get_current_user
from app.services.interview_service import (
    finish_mock_interview,
    start_mock_interview,
    submit_interview_answer,
    to_interview_detail,
    to_interview_summary,
)
from app.services.rate_limit_service import limit_ai_requests

router = APIRouter(prefix="/interviews", tags=["Mock Interviews"])


@router.post(
    "/start",
    response_model=InterviewDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_ai_requests)],
)
def start_interview(
    payload: InterviewStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewDetailResponse:
    """Start a new AI mock interview and generate the opening question."""
    interview = start_mock_interview(db, current_user.id, payload)
    return to_interview_detail(interview)


@router.post(
    "/{interview_id}/answer",
    response_model=InterviewAnswerSubmitResponse,
    dependencies=[Depends(limit_ai_requests)],
)
def submit_answer(
    interview_id: int,
    payload: InterviewAnswerSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewAnswerSubmitResponse:
    """Evaluate the candidate's answer and return the next question or final report."""
    return submit_interview_answer(db, current_user.id, interview_id, payload)


@router.post(
    "/{interview_id}/finish",
    response_model=InterviewDetailResponse,
    dependencies=[Depends(limit_ai_requests)],
)
def finish_interview(
    interview_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewDetailResponse:
    """End an interview session early and generate its final report."""
    interview = finish_mock_interview(db, current_user.id, interview_id)
    return to_interview_detail(interview)


@router.get("/history", response_model=list[InterviewSummaryResponse])
def get_interview_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[InterviewSummaryResponse]:
    """Return all mock interviews belonging to the authenticated user."""
    records = (
        db.query(MockInterview)
        .options(selectinload(MockInterview.conversation_state))
        .filter(MockInterview.user_id == current_user.id)
        .order_by(MockInterview.created_at.desc(), MockInterview.id.desc())
        .all()
    )
    return [to_interview_summary(item) for item in records]


@router.get("/{interview_id}", response_model=InterviewDetailResponse)
def get_interview_detail(
    interview_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewDetailResponse:
    """Return interview details, current question, and evaluated answer history."""
    from app.services.interview_service import _get_owned_interview

    interview = _get_owned_interview(db, current_user.id, interview_id)
    return to_interview_detail(interview)


@router.delete("/{interview_id}", response_model=DeleteInterviewResponse)
def delete_interview(
    interview_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeleteInterviewResponse:
    """Delete a mock interview session owned by the authenticated user."""
    record = (
        db.query(MockInterview)
        .filter(
            MockInterview.id == interview_id,
            MockInterview.user_id == current_user.id,
        )
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mock interview session not found.",
        )
    db.delete(record)
    db.commit()
    return DeleteInterviewResponse(
        message="Mock interview deleted successfully.",
        id=interview_id,
    )
