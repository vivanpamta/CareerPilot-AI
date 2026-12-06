"""Business logic for Personalized Staged Learning Roadmaps."""

from datetime import datetime, timezone
import json
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.learning_roadmap import LearningRoadmap, RoadmapItem
from app.models.resume_analysis import ResumeAnalysis
from app.models.skill_gap import SkillGapAnalysis
from app.schemas.roadmaps import (
    ROADMAP_STAGES,
    RoadmapAIOutput,
    RoadmapDetailResponse,
    RoadmapGenerateRequest,
    RoadmapItemResponse,
    RoadmapSummaryResponse,
)
from app.services.gemini_service import generate_structured_json

ROADMAP_SYSTEM_PROMPT = """You are an expert technical curriculum designer building a practical, step-by-step placement learning roadmap for a student or early-career developer.

Strict rules:
1. Organize every item into these exact 5 logical stages using stage_order 1 to 5 and the exact stage_name:
   - stage_order 1, stage_name "Foundation"
   - stage_order 2, stage_name "Core Technical Skills"
   - stage_order 3, stage_name "Practical Implementation"
   - stage_order 4, stage_name "Projects and Portfolio"
   - stage_order 5, stage_name "Interview Preparation"
2. Include at least 1-2 items per stage (typically 7 to 12 items total), ordered logically within each stage using item_order (1, 2, ...).
3. Base the roadmap on the candidate's actual identified skill gaps and resume context.
4. For each item include:
   - skill_name, why_important, priority ("High", "Medium", or "Low"), estimated_duration (e.g. "1 week", "4-5 days"), practical_exercises (2-3 concrete hands-on tasks), and project_suggestions (1-2 specific mini-project or portfolio ideas).
5. CRITICAL: Do NOT invent or include any specific external URLs, links, websites, course titles, or claim that external resources have been verified."""


def compute_roadmap_progress(items: list[RoadmapItem]) -> tuple[int, int, int]:
    """Return (total_items, completed_items, completion_percentage)."""
    total = len(items)
    completed = sum(1 for item in items if item.is_completed)
    percentage = round((completed * 100) / total) if total > 0 else 0
    return total, completed, percentage


def generate_personalized_roadmap(
    db: Session,
    user_id: int,
    payload: RoadmapGenerateRequest,
) -> LearningRoadmap:
    """Generate and persist a staged learning roadmap from skill gaps or a resume."""
    skill_gap: SkillGapAnalysis | None = None
    resume: ResumeAnalysis | None = None

    if payload.skill_gap_analysis_id is not None:
        skill_gap = (
            db.query(SkillGapAnalysis)
            .filter(
                SkillGapAnalysis.id == payload.skill_gap_analysis_id,
                SkillGapAnalysis.user_id == user_id,
            )
            .first()
        )
        if skill_gap is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected skill gap analysis was not found.",
            )
        target_role = skill_gap.target_role
        if skill_gap.resume_analysis_id is not None:
            resume = (
                db.query(ResumeAnalysis)
                .filter(
                    ResumeAnalysis.id == skill_gap.resume_analysis_id,
                    ResumeAnalysis.user_id == user_id,
                )
                .first()
            )
    else:
        resume = (
            db.query(ResumeAnalysis)
            .filter(
                ResumeAnalysis.id == payload.resume_analysis_id,
                ResumeAnalysis.user_id == user_id,
            )
            .first()
        )
        if resume is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected resume analysis was not found.",
            )
        target_role = payload.target_role or "Software Engineer"

    gap_context = ""
    if skill_gap is not None:
        gap_context = (
            "\n--- IDENTIFIED SKILL GAP DATA START ---\n"
            f"{json.dumps(skill_gap.analysis_json, indent=2)}\n"
            "--- IDENTIFIED SKILL GAP DATA END ---\n"
        )

    resume_context = ""
    if resume is not None:
        resume_context = (
            "\n--- CANDIDATE RESUME TEXT START ---\n"
            f"{resume.extracted_text[:6000]}\n"
            "--- CANDIDATE RESUME TEXT END ---\n"
        )

    user_prompt = (
        f"Target Role: {target_role}\n"
        "Create a structured 5-stage learning roadmap tailored to bridge the candidate's "
        "skill gaps and prepare them for this role."
        f"{gap_context}"
        f"{resume_context}"
    )

    ai_roadmap, model_used = generate_structured_json(
        system_prompt=ROADMAP_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_schema=RoadmapAIOutput,
        temperature=0.2,
    )

    roadmap = LearningRoadmap(
        user_id=user_id,
        skill_gap_analysis_id=skill_gap.id if skill_gap else None,
        resume_analysis_id=resume.id if resume else None,
        target_role=target_role,
        title=ai_roadmap.title[:255],
        summary=ai_roadmap.summary,
        model_used=model_used,
    )
    db.add(roadmap)
    db.flush()

    sorted_items = sorted(
        ai_roadmap.items,
        key=lambda item: (item.stage_order, item.item_order),
    )

    stage_counters: dict[int, int] = {}
    for raw_item in sorted_items:
        stage_order = min(max(raw_item.stage_order, 1), 5)
        stage_name = ROADMAP_STAGES[stage_order]
        stage_counters[stage_order] = stage_counters.get(stage_order, 0) + 1

        db_item = RoadmapItem(
            roadmap_id=roadmap.id,
            user_id=user_id,
            stage_order=stage_order,
            stage_name=stage_name,
            item_order=stage_counters[stage_order],
            skill_name=raw_item.skill_name[:200],
            why_important=raw_item.why_important,
            priority=raw_item.priority,
            estimated_duration=raw_item.estimated_duration[:80],
            practical_exercises=raw_item.practical_exercises,
            project_suggestions=raw_item.project_suggestions,
            is_completed=False,
        )
        db.add(db_item)

    db.commit()
    db.refresh(roadmap)
    return roadmap


def toggle_roadmap_item(
    db: Session,
    user_id: int,
    item_id: int,
    is_completed: bool,
) -> tuple[RoadmapItem, LearningRoadmap]:
    """Update completion state for an item owned by the authenticated user."""
    item = (
        db.query(RoadmapItem)
        .filter(
            RoadmapItem.id == item_id,
            RoadmapItem.user_id == user_id,
        )
        .first()
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Roadmap item not found.",
        )

    item.is_completed = is_completed
    item.completed_at = datetime.now(timezone.utc) if is_completed else None
    item.roadmap.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(item)
    db.refresh(item.roadmap)
    return item, item.roadmap


def to_roadmap_summary(roadmap: LearningRoadmap) -> RoadmapSummaryResponse:
    """Convert a LearningRoadmap ORM record into a summary with progress counts."""
    total, completed, percentage = compute_roadmap_progress(roadmap.items)
    return RoadmapSummaryResponse(
        id=roadmap.id,
        skill_gap_analysis_id=roadmap.skill_gap_analysis_id,
        resume_analysis_id=roadmap.resume_analysis_id,
        target_role=roadmap.target_role,
        title=roadmap.title,
        summary=roadmap.summary,
        model_used=roadmap.model_used,
        total_items=total,
        completed_items=completed,
        completion_percentage=percentage,
        created_at=roadmap.created_at,
        updated_at=roadmap.updated_at,
    )


def to_roadmap_detail(roadmap: LearningRoadmap) -> RoadmapDetailResponse:
    """Convert a LearningRoadmap ORM record into a full detail response."""
    total, completed, percentage = compute_roadmap_progress(roadmap.items)
    ordered_items = sorted(
        roadmap.items,
        key=lambda item: (item.stage_order, item.item_order, item.id),
    )
    return RoadmapDetailResponse(
        id=roadmap.id,
        skill_gap_analysis_id=roadmap.skill_gap_analysis_id,
        resume_analysis_id=roadmap.resume_analysis_id,
        target_role=roadmap.target_role,
        title=roadmap.title,
        summary=roadmap.summary,
        model_used=roadmap.model_used,
        total_items=total,
        completed_items=completed,
        completion_percentage=percentage,
        created_at=roadmap.created_at,
        updated_at=roadmap.updated_at,
        items=[RoadmapItemResponse.model_validate(item) for item in ordered_items],
    )
