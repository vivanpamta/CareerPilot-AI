"""Deterministic Career Readiness Score calculation engine."""

from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.models.job_match import JobMatch
from app.models.mock_interview import MockInterview
from app.models.resume_analysis import ResumeAnalysis
from app.models.skill_gap import SkillGapAnalysis
from app.models.user import User
from app.schemas.career import (
    CareerProfileResponse,
    CareerReadinessResponse,
    ReadinessComponent,
)
from app.services.career_profile_service import build_career_profile

BASE_WEIGHT = 25


def compute_readiness_from_profile(
    db: Session,
    user: User,
    profile: CareerProfileResponse | None = None,
) -> CareerReadinessResponse:
    """Compute a deterministic readiness score with proportional missing-weight redistribution."""
    if profile is None:
        profile = build_career_profile(db, user)

    strong_areas: list[str] = []
    improvement_areas: list[str] = []

    # 1. Resume Quality (25%)
    latest_resume = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == user.id)
        .order_by(ResumeAnalysis.created_at.desc(), ResumeAnalysis.id.desc())
        .first()
    )
    if latest_resume is not None:
        resume_score: int | None = max(0, min(100, int(latest_resume.overall_score)))
        resume_details = (
            f"Based on your latest analyzed resume ({latest_resume.original_filename}): "
            f"{resume_score}/100."
        )
        if resume_score >= 70:
            strong_areas.append(f"Resume presentation & content ({resume_score}/100)")
        else:
            improvement_areas.append(
                f"Strengthen resume quality (currently {resume_score}/100)"
            )
    else:
        resume_score = None
        resume_details = "No resume analysis completed yet."
        improvement_areas.append("Upload and analyze a resume to establish a baseline.")

    # 2. Job Compatibility (25%) — average of recent 5 matches
    recent_matches = (
        db.query(JobMatch)
        .filter(JobMatch.user_id == user.id)
        .order_by(JobMatch.created_at.desc(), JobMatch.id.desc())
        .limit(5)
        .all()
    )
    if recent_matches:
        job_score: int | None = round(
            sum(m.overall_score for m in recent_matches) / len(recent_matches)
        )
        job_details = (
            f"Average compatibility across your {len(recent_matches)} most recent "
            f"job match(es): {job_score}/100."
        )
        if job_score >= 70:
            strong_areas.append(f"Job alignment ({job_score}/100)")
        else:
            improvement_areas.append(
                f"Close job requirement gaps (recent match average {job_score}/100)"
            )
    else:
        job_score = None
        job_details = "No job matching evaluations completed yet."
        improvement_areas.append("Run a Job Match against a target job description.")

    # 3. Skill Readiness (25%) — latest Skill Gap ratio + Learning Roadmap progress
    latest_gap = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == user.id)
        .order_by(SkillGapAnalysis.created_at.desc(), SkillGapAnalysis.id.desc())
        .first()
    )
    has_roadmap_items = profile.learning_roadmaps.total_items > 0
    roadmap_pct = profile.learning_roadmaps.overall_progress_percentage

    gap_ratio_score: int | None = None
    if latest_gap is not None:
        g_json = latest_gap.analysis_json or {}
        existing_cnt = len(g_json.get("existing_skills", []))
        improve_cnt = len(g_json.get("skills_to_improve", []))
        missing_cnt = len(g_json.get("missing_skills", []))
        total_skills = existing_cnt + improve_cnt + missing_cnt
        if total_skills > 0:
            gap_ratio_score = round(
                ((existing_cnt * 1.0 + improve_cnt * 0.5) / total_skills) * 100
            )
        else:
            gap_ratio_score = 0

    if gap_ratio_score is not None and has_roadmap_items:
        skill_score: int | None = round(gap_ratio_score * 0.70 + roadmap_pct * 0.30)
        skill_details = (
            f"70% from latest '{latest_gap.target_role}' skill coverage ({gap_ratio_score}/100) "
            f"+ 30% from learning roadmap progress ({roadmap_pct}%)."
        )
    elif gap_ratio_score is not None:
        skill_score = gap_ratio_score
        skill_details = (
            f"Based on latest '{latest_gap.target_role}' skill coverage: "
            f"{gap_ratio_score}/100 (no roadmap items tracked yet)."
        )
    elif has_roadmap_items:
        skill_score = roadmap_pct
        skill_details = (
            f"Based on learning roadmap completion progress: {roadmap_pct}% "
            "(no skill gap report saved yet)."
        )
    else:
        skill_score = None
        skill_details = "No skill gap analysis or learning roadmap progress recorded yet."
        improvement_areas.append(
            "Complete a Skill Gap Analysis and start tracking a Learning Roadmap."
        )

    if skill_score is not None:
        if skill_score >= 70:
            strong_areas.append(f"Role skill readiness ({skill_score}/100)")
        else:
            improvement_areas.append(
                f"Bridge missing target-role skills and complete roadmap tasks ({skill_score}/100)"
            )

    # 4. Interview Performance (25%) — handles completed vs ended_early separately
    finished_interviews = (
        db.query(MockInterview)
        .filter(
            MockInterview.user_id == user.id,
            MockInterview.status.in_(["completed", "ended_early"]),
            MockInterview.overall_score.isnot(None),
        )
        .order_by(MockInterview.created_at.desc(), MockInterview.id.desc())
        .all()
    )
    if finished_interviews:
        completed_ivs = [iv for iv in finished_interviews if iv.status == "completed"]
        early_ivs = [iv for iv in finished_interviews if iv.status == "ended_early"]

        # Full sessions receive 1.0 weight; early-ended sessions receive 0.75 weight
        # (and their overall_score already penalizes unanswered questions as 0).
        weighted_sum = sum(iv.overall_score * 1.0 for iv in completed_ivs) + sum(
            iv.overall_score * 0.75 for iv in early_ivs
        )
        total_iv_weight = len(completed_ivs) * 1.0 + len(early_ivs) * 0.75
        interview_score: int | None = round(weighted_sum / total_iv_weight)

        parts = []
        if completed_ivs:
            comp_avg = round(
                sum(iv.overall_score for iv in completed_ivs) / len(completed_ivs)
            )
            parts.append(f"{len(completed_ivs)} completed (avg {comp_avg}/100)")
        if early_ivs:
            early_avg = round(
                sum(iv.overall_score for iv in early_ivs) / len(early_ivs)
            )
            parts.append(
                f"{len(early_ivs)} ended early (avg {early_avg}/100, 0.75x session weight)"
            )
        interview_details = "Based on " + " and ".join(parts) + "."

        if interview_score >= 70:
            strong_areas.append(f"Mock interview performance ({interview_score}/100)")
        else:
            improvement_areas.append(
                f"Practice full mock interviews to raise interview score ({interview_score}/100)"
            )
    else:
        interview_score = None
        interview_details = "No completed or finished mock interviews yet."
        improvement_areas.append(
            "Complete at least one AI Mock Interview to measure interview readiness."
        )

    raw_components = [
        ("resume_quality", "Resume Quality", resume_score, resume_details),
        ("job_compatibility", "Job Compatibility", job_score, job_details),
        ("skill_readiness", "Skill Readiness", skill_score, skill_details),
        ("interview_performance", "Interview Performance", interview_score, interview_details),
    ]

    available_count = sum(1 for _, _, sc, _ in raw_components if sc is not None)
    total_avail_base = available_count * BASE_WEIGHT

    components: list[ReadinessComponent] = []
    if available_count == 0:
        for key, label, sc, details in raw_components:
            components.append(
                ReadinessComponent(
                    key=key,
                    label=label,
                    base_weight=BASE_WEIGHT,
                    effective_weight=0.0,
                    available=False,
                    score=None,
                    details=details,
                )
            )
        return CareerReadinessResponse(
            is_calculable=False,
            overall_score=None,
            components=components,
            calculation_explanation=(
                "Career Readiness cannot yet be calculated because no Resume Analysis, "
                "Job Match, Skill Gap / Roadmap, or finished Mock Interview records exist."
            ),
            strong_areas=[],
            areas_needing_improvement=improvement_areas,
            disclaimer=(
                "Career Readiness Score is a deterministic summary of your recorded activity "
                "across CareerPilot AI modules and does not predict hiring or employment outcomes."
            ),
            last_updated_at=datetime.now(timezone.utc),
        )

    weighted_total = 0.0
    available_names: list[str] = []
    missing_names: list[str] = []

    for key, label, sc, details in raw_components:
        if sc is not None:
            eff = round((BASE_WEIGHT / total_avail_base) * 100, 1)
            weighted_total += sc * (BASE_WEIGHT / total_avail_base)
            available_names.append(f"{label} ({eff}%)")
            components.append(
                ReadinessComponent(
                    key=key,
                    label=label,
                    base_weight=BASE_WEIGHT,
                    effective_weight=eff,
                    available=True,
                    score=sc,
                    details=details,
                )
            )
        else:
            missing_names.append(label)
            components.append(
                ReadinessComponent(
                    key=key,
                    label=label,
                    base_weight=BASE_WEIGHT,
                    effective_weight=0.0,
                    available=False,
                    score=None,
                    details=details,
                )
            )

    overall_score = round(weighted_total)
    if missing_names:
        explanation = (
            f"Calculated using {available_count} of 4 available components with weights "
            f"redistributed proportionally: {', '.join(available_names)}. "
            f"Missing components ({', '.join(missing_names)}) were excluded rather than scored as 0 or 100."
        )
    else:
        explanation = (
            "Calculated with equal 25% base weights across all 4 active modules: "
            "Resume Quality, Job Compatibility, Skill Readiness, and Interview Performance."
        )

    return CareerReadinessResponse(
        is_calculable=True,
        overall_score=overall_score,
        components=components,
        calculation_explanation=explanation,
        strong_areas=strong_areas,
        areas_needing_improvement=improvement_areas,
        disclaimer=(
            "Career Readiness Score is a deterministic summary of your recorded activity "
            "across CareerPilot AI modules and does not predict hiring or employment outcomes."
        ),
        last_updated_at=datetime.now(timezone.utc),
    )
