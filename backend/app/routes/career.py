"""AI Career Assistant, Profile, Readiness, Recommendations, Chat, and Action Plan routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models.career_assistant import (
    CareerActionPlan,
    CareerConversation,
    CareerRecommendation,
)
from app.models.user import User
from app.schemas.career import (
    ActionItemResponse,
    ActionItemToggleResponse,
    ActionItemUpdateRequest,
    ActionPlanDetailResponse,
    ActionPlanSummaryResponse,
    CareerProfileResponse,
    CareerReadinessResponse,
    CareerRecommendationDetailResponse,
    CareerRecommendationSummaryResponse,
    ChatConversationCreateRequest,
    ChatConversationDetailResponse,
    ChatConversationSummaryResponse,
    ChatMessageCreateRequest,
    ChatSendMessageResponse,
    DeleteConversationResponse,
)
from app.services.auth_service import get_current_user
from app.services.career_guidance_service import (
    compute_action_plan_progress,
    create_conversation,
    generate_career_action_plan,
    generate_career_recommendations,
    get_owned_conversation,
    send_chat_message,
    to_action_plan_detail,
    to_action_plan_summary,
    to_conversation_detail,
    to_conversation_summary,
    to_recommendation_detail,
    to_recommendation_summary,
    toggle_action_item,
)
from app.services.career_profile_service import build_career_profile
from app.services.career_readiness_service import compute_readiness_from_profile
from app.services.rate_limit_service import limit_ai_requests

router = APIRouter(prefix="/career", tags=["AI Career Assistant"])


# --- Career Profile & Readiness ---


@router.get("/profile", response_model=CareerProfileResponse)
def get_career_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CareerProfileResponse:
    """Return centralized career profile aggregated for the authenticated user."""
    return build_career_profile(db, current_user)


@router.get("/readiness", response_model=CareerReadinessResponse)
def get_career_readiness(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CareerReadinessResponse:
    """Compute deterministic Career Readiness Score with proportional weight redistribution."""
    return compute_readiness_from_profile(db, current_user)


# --- Career Recommendations ---


@router.post(
    "/recommendations/generate",
    response_model=CareerRecommendationDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_ai_requests)],
)
def create_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CareerRecommendationDetailResponse:
    """Generate and persist evidence-based career role recommendations."""
    return generate_career_recommendations(db, current_user)


@router.get(
    "/recommendations",
    response_model=list[CareerRecommendationSummaryResponse],
)
def list_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CareerRecommendationSummaryResponse]:
    """Return saved career recommendation sets for the authenticated user."""
    records = (
        db.query(CareerRecommendation)
        .filter(CareerRecommendation.user_id == current_user.id)
        .order_by(CareerRecommendation.created_at.desc(), CareerRecommendation.id.desc())
        .all()
    )
    return [to_recommendation_summary(item) for item in records]


@router.get(
    "/recommendations/{recommendation_id}",
    response_model=CareerRecommendationDetailResponse,
)
def get_recommendation_detail(
    recommendation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CareerRecommendationDetailResponse:
    """Return a single saved career recommendation set owned by the user."""
    record = (
        db.query(CareerRecommendation)
        .filter(
            CareerRecommendation.id == recommendation_id,
            CareerRecommendation.user_id == current_user.id,
        )
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Career recommendation not found.",
        )
    return to_recommendation_detail(record)


# --- Career Chat Assistant ---


@router.post(
    "/chat/conversations",
    response_model=ChatConversationDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def start_chat_conversation(
    payload: ChatConversationCreateRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatConversationDetailResponse:
    """Create a new AI Career Chat conversation."""
    conv = create_conversation(
        db,
        current_user,
        title=payload.title if payload else None,
    )
    return to_conversation_detail(conv)


@router.get(
    "/chat/conversations",
    response_model=list[ChatConversationSummaryResponse],
)
def list_chat_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ChatConversationSummaryResponse]:
    """Return all chat conversations owned by the authenticated user."""
    convs = (
        db.query(CareerConversation)
        .options(selectinload(CareerConversation.messages))
        .filter(CareerConversation.user_id == current_user.id)
        .order_by(CareerConversation.updated_at.desc(), CareerConversation.id.desc())
        .all()
    )
    return [to_conversation_summary(c) for c in convs]


@router.get(
    "/chat/conversations/{conversation_id}",
    response_model=ChatConversationDetailResponse,
)
def get_chat_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatConversationDetailResponse:
    """Return a single chat conversation and its persisted messages."""
    conv = get_owned_conversation(db, current_user.id, conversation_id)
    return to_conversation_detail(conv)


@router.post(
    "/chat/conversations/{conversation_id}/messages",
    response_model=ChatSendMessageResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_ai_requests)],
)
def post_chat_message(
    conversation_id: int,
    payload: ChatMessageCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatSendMessageResponse:
    """Send a user message to the AI Career Assistant and persist the reply."""
    return send_chat_message(db, current_user, conversation_id, payload.content)


@router.delete(
    "/chat/conversations/{conversation_id}",
    response_model=DeleteConversationResponse,
)
def delete_chat_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeleteConversationResponse:
    """Delete a chat conversation owned by the authenticated user."""
    conv = (
        db.query(CareerConversation)
        .filter(
            CareerConversation.id == conversation_id,
            CareerConversation.user_id == current_user.id,
        )
        .first()
    )
    if conv is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    db.delete(conv)
    db.commit()
    return DeleteConversationResponse(
        message="Conversation deleted successfully.",
        id=conversation_id,
    )


# --- Career Action Plans ---


@router.post(
    "/action-plans/generate",
    response_model=ActionPlanDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_ai_requests)],
)
def create_action_plan(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ActionPlanDetailResponse:
    """Generate a personalized career action plan preserving prior completed progress."""
    return generate_career_action_plan(db, current_user)


@router.get(
    "/action-plans",
    response_model=list[ActionPlanSummaryResponse],
)
def list_action_plans(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ActionPlanSummaryResponse]:
    """Return all saved career action plans owned by the authenticated user."""
    plans = (
        db.query(CareerActionPlan)
        .options(selectinload(CareerActionPlan.items))
        .filter(CareerActionPlan.user_id == current_user.id)
        .order_by(CareerActionPlan.created_at.desc(), CareerActionPlan.id.desc())
        .all()
    )
    return [to_action_plan_summary(p) for p in plans]


@router.get(
    "/action-plans/{plan_id}",
    response_model=ActionPlanDetailResponse,
)
def get_action_plan_detail(
    plan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ActionPlanDetailResponse:
    """Return a single career action plan and its ordered action items."""
    plan = (
        db.query(CareerActionPlan)
        .options(selectinload(CareerActionPlan.items))
        .filter(
            CareerActionPlan.id == plan_id,
            CareerActionPlan.user_id == current_user.id,
        )
        .first()
    )
    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Career action plan not found.",
        )
    return to_action_plan_detail(plan)


@router.patch(
    "/action-items/{item_id}",
    response_model=ActionItemToggleResponse,
)
def update_action_item(
    item_id: int,
    payload: ActionItemUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ActionItemToggleResponse:
    """Toggle completion status for a single career action item."""
    item, plan = toggle_action_item(
        db,
        current_user.id,
        item_id,
        payload.is_completed,
    )
    total, completed, pct = compute_action_plan_progress(plan.items)
    return ActionItemToggleResponse(
        item=ActionItemResponse.model_validate(item),
        plan_id=plan.id,
        total_items=total,
        completed_items=completed,
        completion_percentage=pct,
    )
