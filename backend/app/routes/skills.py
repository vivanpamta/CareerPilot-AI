"""Skill Gap Analysis API route handlers."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.skill_gap import SkillGapAnalysis
from app.models.user import User
from app.schemas.skills import (
    PREDEFINED_ROLES,
    SkillGapDetailResponse,
    SkillGapRequest,
    SkillGapSummaryResponse,
)
from app.services.auth_service import get_current_user
from app.services.rate_limit_service import limit_ai_requests
from app.services.skill_gap_service import run_skill_gap_analysis, to_skill_gap_detail

router = APIRouter(prefix="/skills", tags=["Skill Gap Analysis"])


@router.get("/roles", response_model=list[str])
def get_predefined_roles() -> list[str]:
    """Return the list of predefined target career roles."""
    return PREDEFINED_ROLES


@router.post(
    "/analyze",
    response_model=SkillGapDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_ai_requests)],
)
def analyze_skills(
    payload: SkillGapRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SkillGapDetailResponse:
    """Evaluate a saved resume against a predefined or custom target role."""
    record = run_skill_gap_analysis(db, current_user.id, payload)
    return to_skill_gap_detail(record)


@router.get("/history", response_model=list[SkillGapSummaryResponse])
def get_skill_gap_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SkillGapSummaryResponse]:
    """Return all saved skill gap analyses belonging to the authenticated user."""
    records = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == current_user.id)
        .order_by(SkillGapAnalysis.created_at.desc(), SkillGapAnalysis.id.desc())
        .all()
    )
    return [SkillGapSummaryResponse.model_validate(item) for item in records]


@router.get("/{analysis_id}", response_model=SkillGapDetailResponse)
def get_skill_gap_analysis(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SkillGapDetailResponse:
    """Return a single skill gap analysis belonging to the authenticated user."""
    record = (
        db.query(SkillGapAnalysis)
        .filter(
            SkillGapAnalysis.id == analysis_id,
            SkillGapAnalysis.user_id == current_user.id,
        )
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Skill gap analysis not found.",
        )
    return to_skill_gap_detail(record)
