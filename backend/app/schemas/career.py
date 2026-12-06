"""Pydantic schemas for Career Profile, Readiness, Recommendations, Chat, and Action Plans."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

PriorityLevel = Literal["High", "Medium", "Low"]


# --- Feature A: Centralized Career Profile ---


class ResumeProfileSummary(BaseModel):
    has_resume: bool = False
    latest_resume_id: int | None = None
    latest_filename: str | None = None
    latest_score: int | None = None
    education: list[str] = Field(default_factory=list)
    technical_skills: list[str] = Field(default_factory=list)
    soft_skills: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    experience: list[str] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    analyzed_at: datetime | None = None


class JobMatchBrief(BaseModel):
    id: int
    job_title: str
    company_name: str | None = None
    overall_score: int
    created_at: datetime


class JobMatchingProfileSummary(BaseModel):
    has_job_matches: bool = False
    total_matches: int = 0
    average_compatibility_score: int | None = None
    target_job_roles: list[str] = Field(default_factory=list)
    frequently_missing_skills: list[str] = Field(default_factory=list)
    matching_skills: list[str] = Field(default_factory=list)
    partially_matching_skills: list[str] = Field(default_factory=list)
    recent_matches: list[JobMatchBrief] = Field(default_factory=list)


class SkillGapProfileSummary(BaseModel):
    has_skill_gaps: bool = False
    total_analyses: int = 0
    latest_target_role: str | None = None
    target_roles: list[str] = Field(default_factory=list)
    existing_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    skills_to_improve: list[str] = Field(default_factory=list)
    recommended_projects: list[str] = Field(default_factory=list)


class RoadmapProfileSummary(BaseModel):
    has_roadmaps: bool = False
    total_roadmaps: int = 0
    total_items: int = 0
    completed_items: int = 0
    pending_items: int = 0
    overall_progress_percentage: int = 0
    completed_item_titles: list[str] = Field(default_factory=list)
    pending_item_titles: list[str] = Field(default_factory=list)


class InterviewBrief(BaseModel):
    id: int
    role: str
    interview_type: str
    difficulty: str
    status: str
    overall_score: int | None = None
    answered_questions: int
    total_questions: int
    created_at: datetime


class InterviewProfileSummary(BaseModel):
    has_interviews: bool = False
    total_interviews: int = 0
    completed_count: int = 0
    ended_early_count: int = 0
    average_interview_score: int | None = None
    average_answer_score: int | None = None
    technical_performance: int | None = None
    communication_performance: int | None = None
    strongest_categories: list[str] = Field(default_factory=list)
    frequently_weak_topics: list[str] = Field(default_factory=list)
    recent_interviews: list[InterviewBrief] = Field(default_factory=list)


class ProfileCompleteness(BaseModel):
    resume: bool = False
    job_matching: bool = False
    skill_gap: bool = False
    learning_roadmap: bool = False
    mock_interview: bool = False
    completed_modules: int = 0
    total_modules: int = 5
    completeness_percentage: int = 0
    missing_modules: list[str] = Field(default_factory=list)


class CareerProfileResponse(BaseModel):
    user_id: int
    full_name: str
    completeness: ProfileCompleteness
    resume: ResumeProfileSummary
    job_matching: JobMatchingProfileSummary
    skill_gap: SkillGapProfileSummary
    learning_roadmaps: RoadmapProfileSummary
    mock_interviews: InterviewProfileSummary
    generated_at: datetime


# --- Feature C: Career Readiness Score ---


class ReadinessComponent(BaseModel):
    key: str
    label: str
    base_weight: int
    effective_weight: float
    available: bool
    score: int | None = None
    details: str


class CareerReadinessResponse(BaseModel):
    is_calculable: bool
    overall_score: int | None = None
    components: list[ReadinessComponent]
    calculation_explanation: str
    strong_areas: list[str] = Field(default_factory=list)
    areas_needing_improvement: list[str] = Field(default_factory=list)
    disclaimer: str
    last_updated_at: datetime


# --- Feature B: AI Career Recommendations ---


class RoleRecommendationItem(BaseModel):
    role_title: str = Field(..., min_length=2)
    suitability_score: int = Field(..., ge=0, le=100)
    reasons: list[str] = Field(default_factory=list)
    relevant_existing_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    skills_to_improve: list[str] = Field(default_factory=list)
    suggested_portfolio_projects: list[str] = Field(default_factory=list)
    recommended_next_actions: list[str] = Field(default_factory=list)


class CareerRecommendationsAIOutput(BaseModel):
    profile_basis_summary: str = Field(..., min_length=1)
    recommendations: list[RoleRecommendationItem] = Field(..., min_length=1)
    disclaimer: str = Field(..., min_length=1)


class CareerRecommendationSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    profile_snapshot_summary: dict
    model_used: str
    created_at: datetime
    top_role: str | None = None
    top_score: int | None = None
    recommendation_count: int = 0


class CareerRecommendationDetailResponse(BaseModel):
    id: int
    profile_snapshot_summary: dict
    model_used: str
    created_at: datetime
    data: CareerRecommendationsAIOutput


# --- Feature D: AI Career Chat Assistant ---


class ChatConversationCreateRequest(BaseModel):
    title: str | None = Field(default=None, max_length=200)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ChatMessageCreateRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Please enter a message before sending.")
        return cleaned


class CareerChatAIOutput(BaseModel):
    reply: str = Field(..., min_length=1)
    referenced_profile_areas: list[str] = Field(default_factory=list)
    suggested_follow_ups: list[str] = Field(default_factory=list)


class ChatMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    conversation_id: int
    role: str
    content: str
    model_used: str | None = None
    created_at: datetime


class ChatConversationSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    message_count: int = 0
    created_at: datetime
    updated_at: datetime


class ChatConversationDetailResponse(ChatConversationSummaryResponse):
    messages: list[ChatMessageResponse] = Field(default_factory=list)


class ChatSendMessageResponse(BaseModel):
    conversation: ChatConversationSummaryResponse
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse
    referenced_profile_areas: list[str] = Field(default_factory=list)
    suggested_follow_ups: list[str] = Field(default_factory=list)


class DeleteConversationResponse(BaseModel):
    message: str
    id: int


# --- Feature E: Personalized Career Action Plan ---


class ActionItemAIOutput(BaseModel):
    item_order: int = Field(..., ge=1, le=30)
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=5)
    category: str = Field(..., min_length=2, max_length=80)
    priority: PriorityLevel
    estimated_duration: str = Field(..., min_length=2, max_length=80)
    related_skill_or_role: str | None = Field(default=None, max_length=200)


class ActionPlanAIOutput(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    summary: str = Field(..., min_length=5)
    items: list[ActionItemAIOutput] = Field(..., min_length=5)


class ActionItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    plan_id: int
    item_order: int
    title: str
    description: str
    category: str
    priority: PriorityLevel
    estimated_duration: str
    related_skill_or_role: str | None = None
    is_completed: bool
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class ActionItemUpdateRequest(BaseModel):
    is_completed: bool


class ActionPlanSummaryResponse(BaseModel):
    id: int
    title: str
    summary: str
    model_used: str
    total_items: int
    completed_items: int
    completion_percentage: int
    created_at: datetime
    updated_at: datetime


class ActionPlanDetailResponse(ActionPlanSummaryResponse):
    items: list[ActionItemResponse] = Field(default_factory=list)
    carried_over_completed_count: int = 0


class ActionItemToggleResponse(BaseModel):
    item: ActionItemResponse
    plan_id: int
    total_items: int
    completed_items: int
    completion_percentage: int
