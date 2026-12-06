"""Centralized User Career Profile aggregation across Phase 3-5 modules."""

from collections import Counter
from datetime import datetime, timezone
import json
from sqlalchemy.orm import Session, selectinload

from app.models.job_match import JobMatch
from app.models.learning_roadmap import LearningRoadmap
from app.models.mock_interview import InterviewQuestion, MockInterview
from app.models.resume_analysis import ResumeAnalysis
from app.models.skill_gap import SkillGapAnalysis
from app.models.user import User
from app.schemas.career import (
    CareerProfileResponse,
    InterviewBrief,
    InterviewProfileSummary,
    JobMatchBrief,
    JobMatchingProfileSummary,
    ProfileCompleteness,
    ResumeProfileSummary,
    RoadmapProfileSummary,
    SkillGapProfileSummary,
)


def _unique_ordered(items: list[str], limit: int = 30) -> list[str]:
    """Deduplicate strings case-insensitively while preserving order."""
    seen: set[str] = set()
    result: list[str] = []
    for raw in items:
        cleaned = (raw or "").strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
            if len(result) >= limit:
                break
    return result


def build_career_profile(db: Session, user: User) -> CareerProfileResponse:
    """Aggregate all available CareerPilot AI records for a single authenticated user."""
    # 1. Resume Analysis (latest)
    latest_resume = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == user.id)
        .order_by(ResumeAnalysis.created_at.desc(), ResumeAnalysis.id.desc())
        .first()
    )

    if latest_resume is not None:
        r_json = latest_resume.analysis_json or {}
        resume_summary = ResumeProfileSummary(
            has_resume=True,
            latest_resume_id=latest_resume.id,
            latest_filename=latest_resume.original_filename,
            latest_score=latest_resume.overall_score,
            education=_unique_ordered(r_json.get("education", [])),
            technical_skills=_unique_ordered(r_json.get("technical_skills", [])),
            soft_skills=_unique_ordered(r_json.get("soft_skills", [])),
            projects=_unique_ordered(r_json.get("projects", [])),
            experience=_unique_ordered(r_json.get("experience", [])),
            certifications=_unique_ordered(r_json.get("certifications", [])),
            strengths=_unique_ordered(r_json.get("strengths", [])),
            weaknesses=_unique_ordered(r_json.get("weaknesses", [])),
            analyzed_at=latest_resume.created_at,
        )
    else:
        resume_summary = ResumeProfileSummary()

    # 2. Job Matching
    job_matches = (
        db.query(JobMatch)
        .filter(JobMatch.user_id == user.id)
        .order_by(JobMatch.created_at.desc(), JobMatch.id.desc())
        .all()
    )
    if job_matches:
        avg_job_score = round(
            sum(m.overall_score for m in job_matches) / len(job_matches)
        )
        missing_counter: Counter[str] = Counter()
        matching_all: list[str] = []
        partial_all: list[str] = []
        roles_all: list[str] = []

        for m in job_matches:
            roles_all.append(m.job_title)
            a_json = m.analysis_json or {}
            for sk in a_json.get("missing_technical_skills", []):
                if sk and sk.strip():
                    missing_counter[sk.strip()] += 1
            matching_all.extend(a_json.get("matching_technical_skills", []))
            for p_item in a_json.get("partially_matching_skills", []):
                if isinstance(p_item, dict) and p_item.get("skill"):
                    partial_all.append(p_item["skill"])

        freq_missing = [skill for skill, _ in missing_counter.most_common(15)]
        job_summary = JobMatchingProfileSummary(
            has_job_matches=True,
            total_matches=len(job_matches),
            average_compatibility_score=avg_job_score,
            target_job_roles=_unique_ordered(roles_all, limit=15),
            frequently_missing_skills=freq_missing,
            matching_skills=_unique_ordered(matching_all),
            partially_matching_skills=_unique_ordered(partial_all),
            recent_matches=[
                JobMatchBrief(
                    id=m.id,
                    job_title=m.job_title,
                    company_name=m.company_name,
                    overall_score=m.overall_score,
                    created_at=m.created_at,
                )
                for m in job_matches[:5]
            ],
        )
    else:
        job_summary = JobMatchingProfileSummary()

    # 3. Skill Gap Analysis
    skill_gaps = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == user.id)
        .order_by(SkillGapAnalysis.created_at.desc(), SkillGapAnalysis.id.desc())
        .all()
    )
    if skill_gaps:
        latest_gap = skill_gaps[0]
        g_json = latest_gap.analysis_json or {}
        existing = [
            item["skill"]
            for item in g_json.get("existing_skills", [])
            if isinstance(item, dict) and item.get("skill")
        ]
        missing = [
            item["skill"]
            for item in g_json.get("missing_skills", [])
            if isinstance(item, dict) and item.get("skill")
        ]
        improve = [
            item["skill"]
            for item in g_json.get("skills_to_improve", [])
            if isinstance(item, dict) and item.get("skill")
        ]
        proj_titles = [
            item["title"]
            for item in g_json.get("recommended_projects", [])
            if isinstance(item, dict) and item.get("title")
        ]
        gap_summary = SkillGapProfileSummary(
            has_skill_gaps=True,
            total_analyses=len(skill_gaps),
            latest_target_role=latest_gap.target_role,
            target_roles=_unique_ordered([g.target_role for g in skill_gaps], limit=15),
            existing_skills=_unique_ordered(existing),
            missing_skills=_unique_ordered(missing),
            skills_to_improve=_unique_ordered(improve),
            recommended_projects=_unique_ordered(proj_titles, limit=10),
        )
    else:
        gap_summary = SkillGapProfileSummary()

    # 4. Learning Roadmaps
    roadmaps = (
        db.query(LearningRoadmap)
        .options(selectinload(LearningRoadmap.items))
        .filter(LearningRoadmap.user_id == user.id)
        .order_by(LearningRoadmap.created_at.desc(), LearningRoadmap.id.desc())
        .all()
    )
    if roadmaps:
        all_items = [item for rm in roadmaps for item in rm.items]
        completed = [item for item in all_items if item.is_completed]
        pending = [item for item in all_items if not item.is_completed]
        total_cnt = len(all_items)
        comp_cnt = len(completed)
        pct = round((comp_cnt * 100) / total_cnt) if total_cnt > 0 else 0
        roadmap_summary = RoadmapProfileSummary(
            has_roadmaps=True,
            total_roadmaps=len(roadmaps),
            total_items=total_cnt,
            completed_items=comp_cnt,
            pending_items=len(pending),
            overall_progress_percentage=pct,
            completed_item_titles=_unique_ordered(
                [i.skill_name for i in completed], limit=15
            ),
            pending_item_titles=_unique_ordered(
                [i.skill_name for i in pending], limit=15
            ),
        )
    else:
        roadmap_summary = RoadmapProfileSummary()

    # 5. Mock Interviews
    interviews = (
        db.query(MockInterview)
        .options(
            selectinload(MockInterview.questions).selectinload(
                InterviewQuestion.answer
            )
        )
        .filter(MockInterview.user_id == user.id)
        .order_by(MockInterview.created_at.desc(), MockInterview.id.desc())
        .all()
    )
    if interviews:
        finished = [
            iv
            for iv in interviews
            if iv.status in ("completed", "ended_early") and iv.overall_score is not None
        ]
        completed_ivs = [iv for iv in finished if iv.status == "completed"]
        ended_early_ivs = [iv for iv in finished if iv.status == "ended_early"]

        avg_iv_score = (
            round(sum(iv.overall_score for iv in finished) / len(finished))
            if finished
            else None
        )

        answers = [
            q.answer
            for iv in interviews
            for q in iv.questions
            if q.answer is not None
        ]
        if answers:
            avg_ans_score = round(
                sum(a.overall_score for a in answers) / len(answers)
            )
            tech_perf = round(
                sum(
                    int((a.component_scores_json or {}).get("technical_correctness", 0))
                    for a in answers
                )
                / len(answers)
            )
            comm_perf = round(
                sum(
                    int(
                        (a.component_scores_json or {}).get(
                            "clarity_and_communication", 0
                        )
                    )
                    for a in answers
                )
                / len(answers)
            )
        else:
            avg_ans_score = None
            tech_perf = None
            comm_perf = None

        cat_scores: dict[str, list[int]] = {}
        weak_topics_all: list[str] = []
        for iv in interviews:
            for q in iv.questions:
                if q.answer is not None:
                    cat_scores.setdefault(q.category, []).append(q.answer.overall_score)
            rep = iv.final_report_json or {}
            weak_topics_all.extend(rep.get("suggested_topics_to_revise", []))
            weak_topics_all.extend(rep.get("weakest_areas", []))

        ranked_cats = sorted(
            cat_scores.items(),
            key=lambda kv: sum(kv[1]) / len(kv[1]),
            reverse=True,
        )
        strongest_cats = [cat for cat, _ in ranked_cats[:4]]

        interview_summary = InterviewProfileSummary(
            has_interviews=True,
            total_interviews=len(interviews),
            completed_count=len(completed_ivs),
            ended_early_count=len(ended_early_ivs),
            average_interview_score=avg_iv_score,
            average_answer_score=avg_ans_score,
            technical_performance=tech_perf,
            communication_performance=comm_perf,
            strongest_categories=strongest_cats,
            frequently_weak_topics=_unique_ordered(weak_topics_all, limit=10),
            recent_interviews=[
                InterviewBrief(
                    id=iv.id,
                    role=iv.role,
                    interview_type=iv.interview_type,
                    difficulty=iv.difficulty,
                    status=iv.status,
                    overall_score=iv.overall_score,
                    answered_questions=iv.answered_questions,
                    total_questions=iv.total_questions,
                    created_at=iv.created_at,
                )
                for iv in interviews[:5]
            ],
        )
    else:
        interview_summary = InterviewProfileSummary()

    # Profile Completeness
    module_flags = {
        "Resume Analysis": resume_summary.has_resume,
        "Job Matching": job_summary.has_job_matches,
        "Skill Gap Analysis": gap_summary.has_skill_gaps,
        "Learning Roadmap": roadmap_summary.has_roadmaps,
        "Mock Interviews": interview_summary.has_interviews,
    }
    completed_modules = sum(1 for v in module_flags.values() if v)
    missing_modules = [name for name, present in module_flags.items() if not present]
    completeness = ProfileCompleteness(
        resume=resume_summary.has_resume,
        job_matching=job_summary.has_job_matches,
        skill_gap=gap_summary.has_skill_gaps,
        learning_roadmap=roadmap_summary.has_roadmaps,
        mock_interview=interview_summary.has_interviews,
        completed_modules=completed_modules,
        total_modules=5,
        completeness_percentage=round((completed_modules * 100) / 5),
        missing_modules=missing_modules,
    )

    return CareerProfileResponse(
        user_id=user.id,
        full_name=user.full_name,
        completeness=completeness,
        resume=resume_summary,
        job_matching=job_summary,
        skill_gap=gap_summary,
        learning_roadmaps=roadmap_summary,
        mock_interviews=interview_summary,
        generated_at=datetime.now(timezone.utc),
    )


def build_ai_profile_context(profile: CareerProfileResponse) -> str:
    """Serialize a compact, PII-free profile snapshot for Gemini context."""
    payload = {
        "profile_completeness_percent": profile.completeness.completeness_percentage,
        "missing_modules": profile.completeness.missing_modules,
        "resume": (
            {
                "score": profile.resume.latest_score,
                "education": profile.resume.education[:5],
                "technical_skills": profile.resume.technical_skills[:20],
                "soft_skills": profile.resume.soft_skills[:10],
                "projects": profile.resume.projects[:6],
                "experience": profile.resume.experience[:6],
                "certifications": profile.resume.certifications[:6],
                "strengths": profile.resume.strengths[:5],
                "weaknesses": profile.resume.weaknesses[:5],
            }
            if profile.resume.has_resume
            else None
        ),
        "job_matching": (
            {
                "total_matches": profile.job_matching.total_matches,
                "average_compatibility_score": profile.job_matching.average_compatibility_score,
                "target_job_roles": profile.job_matching.target_job_roles[:8],
                "matching_skills": profile.job_matching.matching_skills[:12],
                "partially_matching_skills": profile.job_matching.partially_matching_skills[:10],
                "frequently_missing_skills": profile.job_matching.frequently_missing_skills[:12],
            }
            if profile.job_matching.has_job_matches
            else None
        ),
        "skill_gap": (
            {
                "latest_target_role": profile.skill_gap.latest_target_role,
                "target_roles": profile.skill_gap.target_roles[:8],
                "existing_skills": profile.skill_gap.existing_skills[:15],
                "skills_to_improve": profile.skill_gap.skills_to_improve[:10],
                "missing_skills": profile.skill_gap.missing_skills[:12],
                "recommended_projects": profile.skill_gap.recommended_projects[:5],
            }
            if profile.skill_gap.has_skill_gaps
            else None
        ),
        "learning_roadmaps": (
            {
                "overall_progress_percentage": profile.learning_roadmaps.overall_progress_percentage,
                "completed_items": profile.learning_roadmaps.completed_items,
                "pending_items": profile.learning_roadmaps.pending_items,
                "completed_skills": profile.learning_roadmaps.completed_item_titles[:10],
                "pending_skills": profile.learning_roadmaps.pending_item_titles[:10],
            }
            if profile.learning_roadmaps.has_roadmaps
            else None
        ),
        "mock_interviews": (
            {
                "total_interviews": profile.mock_interviews.total_interviews,
                "completed_count": profile.mock_interviews.completed_count,
                "ended_early_count": profile.mock_interviews.ended_early_count,
                "average_interview_score": profile.mock_interviews.average_interview_score,
                "average_answer_score": profile.mock_interviews.average_answer_score,
                "technical_performance": profile.mock_interviews.technical_performance,
                "communication_performance": profile.mock_interviews.communication_performance,
                "strongest_categories": profile.mock_interviews.strongest_categories,
                "frequently_weak_topics": profile.mock_interviews.frequently_weak_topics[:8],
            }
            if profile.mock_interviews.has_interviews
            else None
        ),
    }
    return json.dumps(payload, indent=2)
