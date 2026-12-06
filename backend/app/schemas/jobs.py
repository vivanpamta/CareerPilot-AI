"""Pydantic schemas for AI Job Matching."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator


class JobMatchRequest(BaseModel):
    """Input payload for comparing a saved resume against a job description."""

    resume_analysis_id: int = Field(..., gt=0)
    job_title: str = Field(..., min_length=2, max_length=200)
    company_name: str | None = Field(default=None, max_length=200)
    job_description: str = Field(..., min_length=30, max_length=15000)

    @field_validator("job_title")
    @classmethod
    def validate_job_title(cls, value: str) -> str:
        """Ensure job title is non-blank."""
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Job title must be at least 2 characters long.")
        return cleaned

    @field_validator("company_name")
    @classmethod
    def clean_company_name(cls, value: str | None) -> str | None:
        """Normalize optional company name."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("job_description")
    @classmethod
    def validate_job_description(cls, value: str) -> str:
        """Ensure job description contains meaningful text."""
        cleaned = value.strip()
        if len(cleaned) < 30:
            raise ValueError(
                "Please paste a complete job description (at least 30 characters)."
            )
        return cleaned


class JobMatchComponentScores(BaseModel):
    """Weighted rubric component scores (each 0-100)."""

    technical_skills_match: int = Field(..., ge=0, le=100)
    relevant_projects_and_experience: int = Field(..., ge=0, le=100)
    education_and_qualifications: int = Field(..., ge=0, le=100)
    job_specific_requirements: int = Field(..., ge=0, le=100)
    resume_relevance_and_evidence: int = Field(..., ge=0, le=100)


class JobMatchComponentDeductions(BaseModel):
    """Clear explanation of why points were deducted in each rubric category."""

    technical_skills_match: str = Field(..., min_length=1)
    relevant_projects_and_experience: str = Field(..., min_length=1)
    education_and_qualifications: str = Field(..., min_length=1)
    job_specific_requirements: str = Field(..., min_length=1)
    resume_relevance_and_evidence: str = Field(..., min_length=1)


class PartialSkillMatch(BaseModel):
    """Skill partially demonstrated in the resume."""

    skill: str = Field(..., min_length=1)
    resume_evidence: str = Field(..., min_length=1)
    gap_note: str = Field(..., min_length=1)


class JobMatchAIOutput(BaseModel):
    """Structured JSON returned by Gemini for job compatibility analysis."""

    component_scores: JobMatchComponentScores
    component_deductions: JobMatchComponentDeductions
    matching_technical_skills: list[str] = Field(default_factory=list)
    missing_technical_skills: list[str] = Field(default_factory=list)
    partially_matching_skills: list[PartialSkillMatch] = Field(default_factory=list)
    matching_qualifications: list[str] = Field(default_factory=list)
    relevant_projects_and_experience: list[str] = Field(default_factory=list)
    missing_qualifications_or_experience: list[str] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    disclaimer: str = Field(..., min_length=1)


class JobMatchSummaryResponse(BaseModel):
    """Summary entry for saved job match history."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    resume_analysis_id: int | None
    resume_filename: str
    job_title: str
    company_name: str | None
    overall_score: int
    model_used: str
    created_at: datetime


class JobMatchDetailResponse(JobMatchSummaryResponse):
    """Detailed job compatibility report including rubric weights and deductions."""

    job_description: str
    rubric_weights: dict[str, int]
    component_scores: JobMatchComponentScores
    analysis: JobMatchAIOutput
    updated_at: datetime


class DeleteJobMatchResponse(BaseModel):
    """Confirmation payload after deleting a job match record."""

    message: str
    id: int


class ResumeSkillOverlapHint(BaseModel):
    """Deterministic keyword overlap between user's latest resume and a job listing."""

    resume_analysis_id: int
    resume_filename: str
    matching_skills: list[str] = Field(default_factory=list)
    overlap_count: int = Field(..., ge=0)
    match_percentage: int = Field(..., ge=0, le=100)
    disclaimer: str


class DiscoveredJobPublic(BaseModel):
    """Public discovered job summary returned in paginated discovery searches."""

    id: int
    external_source: str
    source_label: str
    external_job_id: str | None
    title: str
    company_name: str
    location: str | None
    work_mode: str | None
    job_type: str | None
    experience_level: str | None
    description_preview: str
    apply_url: str | None
    tags: list[str] = Field(default_factory=list)
    salary_text: str | None
    is_external_remote: bool
    is_active: bool
    posted_at: datetime | None
    expires_at: datetime | None
    fetched_at: datetime
    skill_overlap: ResumeSkillOverlapHint | None = None


class DiscoveredJobDetailResponse(DiscoveredJobPublic):
    """Detailed discovered job payload including sanitized plain-text description."""

    description: str


class DiscoveredJobsListResponse(BaseModel):
    """Paginated job discovery search response."""

    items: list[DiscoveredJobPublic] = Field(default_factory=list)
    total: int = Field(..., ge=0)
    limit: int = Field(..., ge=1)
    offset: int = Field(..., ge=0)
    has_more: bool
    cache_ttl_hours: int
    last_synced_at: datetime | None
    providers_available: list[str] = Field(default_factory=list)


class ProviderSyncStatusItem(BaseModel):
    """Per-provider sync result summary."""

    provider: str
    source_label: str
    status: str
    fetched_count: int = Field(default=0, ge=0)
    upserted_count: int = Field(default=0, ge=0)
    deactivated_count: int = Field(default=0, ge=0)
    skipped_cooldown: bool = False
    message: str


class JobDiscoverySyncResponse(BaseModel):
    """Summary response from controlled job discovery sync."""

    synced_at: datetime
    total_active_listings: int = Field(..., ge=0)
    providers: list[ProviderSyncStatusItem] = Field(default_factory=list)
