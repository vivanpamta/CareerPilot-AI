"""Pydantic schemas for Skill Gap Analysis."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

PREDEFINED_ROLES: list[str] = [
    "Python Developer",
    "Java Developer",
    "Frontend Developer",
    "Backend Developer",
    "Full Stack Developer",
    "Data Analyst",
    "Data Scientist",
    "Machine Learning Engineer",
    "Software Engineer",
    "DevOps Engineer",
]

PriorityLevel = Literal["High", "Medium", "Low"]


class SkillGapRequest(BaseModel):
    """Input payload for evaluating a resume against a target role."""

    resume_analysis_id: int = Field(..., gt=0)
    target_role: str = Field(..., min_length=2, max_length=200)
    is_custom_role: bool = False

    @field_validator("target_role")
    @classmethod
    def validate_target_role(cls, value: str) -> str:
        """Ensure target role is clean and non-blank."""
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Target role must be at least 2 characters long.")
        return cleaned


class SkillAssessmentItem(BaseModel):
    """Individual skill evaluation with priority and resume-backed reasoning."""

    skill: str = Field(..., min_length=1)
    priority: PriorityLevel
    evidence_or_reason: str = Field(..., min_length=1)


class RecommendedProjectItem(BaseModel):
    """Project suggestion designed to demonstrate missing or weak skills."""

    title: str = Field(..., min_length=1)
    description: str = Field(..., min_length=1)
    skills_demonstrated: list[str] = Field(default_factory=list)


class SkillGapAIOutput(BaseModel):
    """Structured JSON returned by Gemini for skill gap analysis."""

    role_overview: str = Field(..., min_length=1)
    existing_skills: list[SkillAssessmentItem] = Field(default_factory=list)
    skills_to_improve: list[SkillAssessmentItem] = Field(default_factory=list)
    missing_skills: list[SkillAssessmentItem] = Field(default_factory=list)
    important_tools_and_technologies: list[SkillAssessmentItem] = Field(
        default_factory=list
    )
    recommended_projects: list[RecommendedProjectItem] = Field(default_factory=list)
    disclaimer: str = Field(..., min_length=1)


class SkillGapSummaryResponse(BaseModel):
    """Summary entry for saved skill gap analysis history."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    resume_analysis_id: int | None
    resume_filename: str
    target_role: str
    is_custom_role: bool
    model_used: str
    created_at: datetime


class SkillGapDetailResponse(SkillGapSummaryResponse):
    """Full skill gap analysis response."""

    analysis: SkillGapAIOutput
    updated_at: datetime
