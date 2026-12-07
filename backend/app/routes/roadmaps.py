"""Personalized Learning Roadmap API route handlers."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models.learning_roadmap import LearningRoadmap
from app.models.user import User
from app.schemas.roadmaps import (
    RoadmapDetailResponse,
    RoadmapGenerateRequest,
    RoadmapItemResponse,
    RoadmapItemToggleResponse,
    RoadmapItemUpdateRequest,
    RoadmapSummaryResponse,
)
from app.services.auth_service import get_current_user
from app.services.rate_limit_service import limit_ai_requests
from app.services.roadmap_service import (
    compute_roadmap_progress,
    generate_personalized_roadmap,
    to_roadmap_detail,
    to_roadmap_summary,
    toggle_roadmap_item,
)

router = APIRouter(prefix="/roadmaps", tags=["Learning Roadmaps"])


@router.post(
    "/generate",
    response_model=RoadmapDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_ai_requests)],
)
def generate_roadmap(
    payload: RoadmapGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoadmapDetailResponse:
    """Generate and persist a 5-stage personalized learning roadmap."""
    roadmap = generate_personalized_roadmap(db, current_user.id, payload)
    return to_roadmap_detail(roadmap)


@router.get("", response_model=list[RoadmapSummaryResponse])
def list_roadmaps(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RoadmapSummaryResponse]:
    """Return all learning roadmaps owned by the authenticated user."""
    roadmaps = (
        db.query(LearningRoadmap)
        .options(selectinload(LearningRoadmap.items))
        .filter(LearningRoadmap.user_id == current_user.id)
        .order_by(LearningRoadmap.created_at.desc(), LearningRoadmap.id.desc())
        .all()
    )
    return [to_roadmap_summary(item) for item in roadmaps]


@router.get("/{roadmap_id}", response_model=RoadmapDetailResponse)
def get_roadmap(
    roadmap_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoadmapDetailResponse:
    """Return a single learning roadmap and its ordered items."""
    roadmap = (
        db.query(LearningRoadmap)
        .options(selectinload(LearningRoadmap.items))
        .filter(
            LearningRoadmap.id == roadmap_id,
            LearningRoadmap.user_id == current_user.id,
        )
        .first()
    )
    if roadmap is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Learning roadmap not found.",
        )
    return to_roadmap_detail(roadmap)


@router.patch("/items/{item_id}", response_model=RoadmapItemToggleResponse)
def update_roadmap_item(
    item_id: int,
    payload: RoadmapItemUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoadmapItemToggleResponse:
    """Mark a roadmap learning item completed or incomplete."""
    item, roadmap = toggle_roadmap_item(
        db,
        current_user.id,
        item_id,
        payload.is_completed,
    )
    total, completed, percentage = compute_roadmap_progress(roadmap.items)
    return RoadmapItemToggleResponse(
        item=RoadmapItemResponse.model_validate(item),
        roadmap_id=roadmap.id,
        total_items=total,
        completed_items=completed,
        completion_percentage=percentage,
    )
