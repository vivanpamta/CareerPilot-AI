"""Business logic for AI Skill Gap Analysis."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.resume_analysis import ResumeAnalysis
from app.models.skill_gap import SkillGapAnalysis
from app.schemas.skills import (
    PREDEFINED_ROLES,
    SkillGapAIOutput,
    SkillGapDetailResponse,
    SkillGapRequest,
)
from app.services.gemini_service import generate_structured_json

SKILL_GAP_SYSTEM_PROMPT = """You are an experienced technical mentor evaluating a candidate's resume against the real-world expectations of a specific target engineering or data role.

Strict rules:
1. Tailor requirements specifically to the requested target role (for example, a Data Analyst expects SQL, Excel/BI, statistics, Python/R, and visualization, whereas a DevOps Engineer expects Linux, CI/CD, containers, cloud, and IaC). Do not return generic one-size-fits-all skills.
2. Evaluate ONLY against actual evidence in the provided resume text. Never invent skills, tools, projects, or experience.
3. Categorize skills cleanly into:
   - existing_skills: clearly demonstrated in the resume.
   - skills_to_improve: partially visible or foundational in the resume but needing deeper production-level proficiency for this role.
   - missing_skills: important technical skills expected for this target role that are absent from the resume.
   - important_tools_and_technologies: specific tools, frameworks, or platforms important for this target role that the candidate should learn or strengthen.
4. Assign a realistic priority (High, Medium, or Low) to every skill/tool item and explain why in evidence_or_reason.
5. Provide concrete recommended_projects tailored to this target role that demonstrate the missing/weak skills.
6. In disclaimer, note that recommendations are guidance for skill development and do not guarantee job placement."""


def run_skill_gap_analysis(
    db: Session,
    user_id: int,
    payload: SkillGapRequest,
) -> SkillGapAnalysis:
    """Evaluate a saved resume against a predefined or custom target role."""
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

    is_custom = payload.is_custom_role or (payload.target_role not in PREDEFINED_ROLES)

    user_prompt = (
        f"Target Role: {payload.target_role}\n"
        f"Role Type: {'Custom Role' if is_custom else 'Standard Industry Role'}\n\n"
        "--- CANDIDATE RESUME TEXT START ---\n"
        f"{resume.extracted_text}\n"
        "--- CANDIDATE RESUME TEXT END ---"
    )

    ai_result, model_used = generate_structured_json(
        system_prompt=SKILL_GAP_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_schema=SkillGapAIOutput,
        temperature=0.2,
    )

    record = SkillGapAnalysis(
        user_id=user_id,
        resume_analysis_id=resume.id,
        resume_filename=resume.original_filename,
        target_role=payload.target_role,
        is_custom_role=is_custom,
        analysis_json=ai_result.model_dump(),
        model_used=model_used,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def to_skill_gap_detail(record: SkillGapAnalysis) -> SkillGapDetailResponse:
    """Convert a SkillGapAnalysis ORM instance into a validated detail response."""
    return SkillGapDetailResponse(
        id=record.id,
        resume_analysis_id=record.resume_analysis_id,
        resume_filename=record.resume_filename,
        target_role=record.target_role,
        is_custom_role=record.is_custom_role,
        model_used=record.model_used,
        created_at=record.created_at,
        updated_at=record.updated_at,
        analysis=SkillGapAIOutput.model_validate(record.analysis_json),
    )
