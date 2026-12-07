"""Resume upload, AI analysis, and user history route handlers."""

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.resume_analysis import ResumeAnalysis
from app.models.user import User
from app.schemas.resume import (
    DeleteResumeAnalysisResponse,
    ResumeAnalysisData,
    ResumeAnalysisDetailResponse,
    ResumeAnalysisSummaryResponse,
)
from app.services.auth_service import get_current_user
from app.services.gemini_service import analyze_resume_with_gemini
from app.services.parser_service import parse_uploaded_resume
from app.services.rate_limit_service import limit_ai_requests

router = APIRouter(prefix="/resume", tags=["Resume Analysis"])


def _to_detail_response(record: ResumeAnalysis) -> ResumeAnalysisDetailResponse:
    """Convert a ResumeAnalysis ORM record into a validated detail response."""
    preview = record.extracted_text[:600]
    if len(record.extracted_text) > 600:
        preview = f"{preview}..."

    return ResumeAnalysisDetailResponse(
        id=record.id,
        original_filename=record.original_filename,
        file_type=record.file_type,
        file_size_bytes=record.file_size_bytes,
        overall_score=record.overall_score,
        model_used=record.model_used,
        created_at=record.created_at,
        extracted_text_preview=preview,
        analysis=ResumeAnalysisData.model_validate(record.analysis_json),
    )


@router.post(
    "/analyze",
    response_model=ResumeAnalysisDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_ai_requests)],
)
async def analyze_resume(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeAnalysisDetailResponse:
    """Upload a PDF or DOCX resume, analyze it with Gemini, and persist the result."""
    parsed = await parse_uploaded_resume(file)
    analysis_data, model_used = analyze_resume_with_gemini(parsed.extracted_text)

    record = ResumeAnalysis(
        user_id=current_user.id,
        original_filename=parsed.filename,
        file_type=parsed.file_type,
        file_size_bytes=parsed.file_size_bytes,
        extracted_text=parsed.extracted_text,
        overall_score=analysis_data.overall_score,
        analysis_json=analysis_data.model_dump(),
        model_used=model_used,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _to_detail_response(record)


@router.get("/history", response_model=list[ResumeAnalysisSummaryResponse])
def get_resume_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ResumeAnalysisSummaryResponse]:
    """Return all saved resume analyses owned by the authenticated user."""
    records = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == current_user.id)
        .order_by(ResumeAnalysis.created_at.desc(), ResumeAnalysis.id.desc())
        .all()
    )
    return [ResumeAnalysisSummaryResponse.model_validate(item) for item in records]


@router.get("/{analysis_id}", response_model=ResumeAnalysisDetailResponse)
def get_resume_analysis(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeAnalysisDetailResponse:
    """Return a single saved resume analysis belonging to the authenticated user."""
    record = (
        db.query(ResumeAnalysis)
        .filter(
            ResumeAnalysis.id == analysis_id,
            ResumeAnalysis.user_id == current_user.id,
        )
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume analysis not found.",
        )
    return _to_detail_response(record)


@router.delete("/{analysis_id}", response_model=DeleteResumeAnalysisResponse)
def delete_resume_analysis(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeleteResumeAnalysisResponse:
    """Delete a resume analysis belonging to the authenticated user."""
    record = (
        db.query(ResumeAnalysis)
        .filter(
            ResumeAnalysis.id == analysis_id,
            ResumeAnalysis.user_id == current_user.id,
        )
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume analysis not found.",
        )

    db.delete(record)
    db.commit()
    return DeleteResumeAnalysisResponse(
        message="Resume analysis deleted successfully.",
        id=analysis_id,
    )
