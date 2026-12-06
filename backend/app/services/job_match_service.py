"""Business logic and deterministic weighted rubric for AI Job Matching."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.job_match import JobMatch
from app.models.resume_analysis import ResumeAnalysis
from app.schemas.jobs import (
    JobMatchAIOutput,
    JobMatchComponentScores,
    JobMatchDetailResponse,
    JobMatchRequest,
)
from app.services.gemini_service import generate_structured_json

RUBRIC_WEIGHTS_PERCENT: dict[str, int] = {
    "technical_skills_match": 40,
    "relevant_projects_and_experience": 25,
    "education_and_qualifications": 15,
    "job_specific_requirements": 10,
    "resume_relevance_and_evidence": 10,
}

JOB_MATCH_SYSTEM_PROMPT = """You are an objective technical recruiter and career advisor evaluating how well a candidate's resume matches a specific job description.

Strict rules:
1. Rely ONLY on explicit evidence in the provided resume text. Never invent skills, experience, projects, or credentials.
2. Never give credit for a skill just because it appears in the job description; require clear resume evidence.
3. Distinguish clearly between:
   - matching_technical_skills: explicitly demonstrated in the resume.
   - partially_matching_skills: related/foundational evidence exists (e.g., JavaScript shown when TypeScript is asked, or basic SQL when PostgreSQL tuning is asked), explaining both the evidence and the gap.
   - missing_technical_skills: required/preferred in the job description with no supporting resume evidence.
4. Score each of the 5 rubric criteria independently from 0 to 100:
   - technical_skills_match (40% weight)
   - relevant_projects_and_experience (25% weight)
   - education_and_qualifications (15% weight)
   - job_specific_requirements (10% weight)
   - resume_relevance_and_evidence (10% weight)
5. In component_deductions, explicitly explain why points were deducted in each of the 5 categories based on missing or weak resume evidence.
6. In disclaimer, explicitly state that this compatibility score reflects rubric-weighted alignment between resume text and job description only, and does NOT represent a probability of getting hired or selected."""


def calculate_weighted_job_score(scores: JobMatchComponentScores) -> int:
    """Compute final job compatibility score deterministically from rubric weights."""
    total = (
        scores.technical_skills_match * RUBRIC_WEIGHTS_PERCENT["technical_skills_match"]
        + scores.relevant_projects_and_experience
        * RUBRIC_WEIGHTS_PERCENT["relevant_projects_and_experience"]
        + scores.education_and_qualifications
        * RUBRIC_WEIGHTS_PERCENT["education_and_qualifications"]
        + scores.job_specific_requirements
        * RUBRIC_WEIGHTS_PERCENT["job_specific_requirements"]
        + scores.resume_relevance_and_evidence
        * RUBRIC_WEIGHTS_PERCENT["resume_relevance_and_evidence"]
    )
    return round(total / 100)


def run_job_match(
    db: Session,
    user_id: int,
    payload: JobMatchRequest,
) -> JobMatch:
    """Evaluate a user's saved resume against a job description and persist the result."""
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

    company_line = f"Company: {payload.company_name}\n" if payload.company_name else ""
    user_prompt = (
        f"Target Job Title: {payload.job_title}\n"
        f"{company_line}"
        "\n--- JOB DESCRIPTION START ---\n"
        f"{payload.job_description}\n"
        "--- JOB DESCRIPTION END ---\n\n"
        "--- CANDIDATE RESUME TEXT START ---\n"
        f"{resume.extracted_text}\n"
        "--- CANDIDATE RESUME TEXT END ---"
    )

    ai_result, model_used = generate_structured_json(
        system_prompt=JOB_MATCH_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_schema=JobMatchAIOutput,
        temperature=0.2,
    )

    overall_score = calculate_weighted_job_score(ai_result.component_scores)

    record = JobMatch(
        user_id=user_id,
        resume_analysis_id=resume.id,
        resume_filename=resume.original_filename,
        job_title=payload.job_title,
        company_name=payload.company_name,
        job_description=payload.job_description,
        overall_score=overall_score,
        component_scores=ai_result.component_scores.model_dump(),
        analysis_json=ai_result.model_dump(),
        model_used=model_used,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def to_job_match_detail(record: JobMatch) -> JobMatchDetailResponse:
    """Convert a JobMatch ORM instance into a validated detail response."""
    return JobMatchDetailResponse(
        id=record.id,
        resume_analysis_id=record.resume_analysis_id,
        resume_filename=record.resume_filename,
        job_title=record.job_title,
        company_name=record.company_name,
        overall_score=record.overall_score,
        model_used=record.model_used,
        created_at=record.created_at,
        updated_at=record.updated_at,
        job_description=record.job_description,
        rubric_weights=RUBRIC_WEIGHTS_PERCENT,
        component_scores=JobMatchComponentScores.model_validate(record.component_scores),
        analysis=JobMatchAIOutput.model_validate(record.analysis_json),
    )
