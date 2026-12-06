"""Pydantic schemas for resume upload, AI analysis, and history responses."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class SectionScores(BaseModel):
    """Section-level quality scores out of 100."""

    professional_summary: int = Field(..., ge=0, le=100)
    technical_skills: int = Field(..., ge=0, le=100)
    soft_skills: int = Field(..., ge=0, le=100)
    education: int = Field(..., ge=0, le=100)
    projects: int = Field(..., ge=0, le=100)
    experience: int = Field(..., ge=0, le=100)
    certifications: int = Field(..., ge=0, le=100)
    achievements: int = Field(..., ge=0, le=100)
    formatting_and_readability: int = Field(..., ge=0, le=100)
    grammar_and_writing: int = Field(..., ge=0, le=100)


class ResumeAnalysisData(BaseModel):
    """Structured AI evaluation produced by Gemini and validated by Pydantic."""

    overall_score: int = Field(..., ge=0, le=100)
    professional_summary: str = Field(..., min_length=1)
    technical_skills: list[str] = Field(default_factory=list)
    soft_skills: list[str] = Field(default_factory=list)
    education: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    experience: list[str] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    achievements: list[str] = Field(default_factory=list)
    formatting_and_readability_feedback: str = Field(..., min_length=1)
    grammar_and_writing_feedback: str = Field(..., min_length=1)
    section_scores: SectionScores
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    improvement_suggestions: list[str] = Field(default_factory=list)
    actionable_recommendations: list[str] = Field(default_factory=list)
    disclaimer: str = Field(..., min_length=1)


class ResumeAnalysisSummaryResponse(BaseModel):
    """Lightweight summary item returned in the user's analysis history list."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    original_filename: str
    file_type: str
    file_size_bytes: int
    overall_score: int
    model_used: str
    created_at: datetime


class ResumeAnalysisDetailResponse(ResumeAnalysisSummaryResponse):
    """Full resume analysis response returned for a single analysis record."""

    extracted_text_preview: str
    analysis: ResumeAnalysisData


class DeleteResumeAnalysisResponse(BaseModel):
    """Confirmation payload returned after deleting an analysis record."""

    message: str
    id: int
