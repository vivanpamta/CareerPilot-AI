"""Business logic, sequential question orchestration, and weighted scoring for AI Mock Interviews."""

from datetime import datetime, timezone
import json
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models.mock_interview import (
    InterviewAnswer,
    InterviewQuestion,
    MockInterview,
)
from app.models.resume_analysis import ResumeAnalysis
from app.schemas.interviews import (
    AnswerComponentScores,
    AnswerEvaluationAIOutput,
    FinalInterviewReport,
    FinalReportAIOutput,
    InterviewAnswerPublic,
    InterviewAnswerSubmitRequest,
    InterviewAnswerSubmitResponse,
    InterviewDetailResponse,
    InterviewQuestionPublic,
    InterviewQuestionReview,
    InterviewStartRequest,
    QuestionGenerationAIOutput,
)
from app.services.gemini_service import generate_structured_json

INTERVIEW_RUBRIC_WEIGHTS: dict[str, int] = {
    "technical_correctness": 35,
    "conceptual_understanding": 25,
    "relevance_to_question": 15,
    "clarity_and_communication": 15,
    "completeness": 10,
}

QUESTION_GEN_SYSTEM_PROMPT = """You are a realistic, fair technical and behavioral interviewer conducting a structured one-question-at-a-time mock interview.

Strict rules:
1. Generate ONLY ONE next interview question tailored to the target role, interview_type ("Technical", "HR / Behavioral", or "Mixed"), and difficulty ("Beginner", "Intermediate", or "Advanced").
2. If resume text is provided, personalize questions around projects, skills, or experience actually mentioned in the resume without inventing anything not written there.
3. If a job description is provided, align questions with its real requirements.
4. Never repeat or closely paraphrase any previously asked questions in this session.
5. For "Mixed" interviews, alternate naturally between technical and HR/behavioral questions.
6. Provide concise expected_concepts and internal_answer_guidance for backend grading (this guidance is kept internal and never shown before submission).
7. Include an optional_hint only when a subtle clarification helps frame a broad or tricky question; otherwise set optional_hint to null."""

EVALUATION_SYSTEM_PROMPT = """You are an impartial senior interviewer evaluating a candidate's response to a single mock interview question.

Score each of the 5 rubric categories independently from 0 to 100:
- technical_correctness (35% weight)
- conceptual_understanding (25% weight)
- relevance_to_question (15% weight)
- clarity_and_communication (15% weight)
- completeness (10% weight)

Strict grading rules:
1. Evaluate actual meaning, accuracy, and reasoning—never give high marks for mere keyword stuffing.
2. Do not reward unrelated, off-topic, or fabricated content.
3. Accept technically equivalent explanations and valid alternative engineering approaches without penalty.
4. Be fair to concise, short answers when they are technically accurate; distinguish clearly between an incorrect answer and a correct-but-incomplete answer.
5. Handle extremely short, vague, or non-substantive answers honestly with low completeness/correctness scores and clear feedback.
6. Never invent technical facts.
7. In suggested_improved_answer, write an educational model answer showing how a strong candidate would structure the response—clearly as an example for learning, not as the candidate's own submission."""

FINAL_REPORT_SYSTEM_PROMPT = """You are a senior interview coach writing a constructive final summary report after a mock interview session.

Strict rules:
1. Base the assessment strictly on the candidate's actual questions, answers, and stored evaluation scores provided.
2. Never treat unanswered questions as correct or assume knowledge the candidate did not demonstrate.
3. If the interview ended early, acknowledge the partial completion fairly.
4. Provide specific strongest_areas, weakest_areas, technical_knowledge_assessment, communication_assessment, improvement_recommendations, suggested_topics_to_revise, and recommended_next_practice_steps."""


def calculate_weighted_answer_score(scores: AnswerComponentScores) -> int:
    """Calculate overall answer score deterministically from fixed rubric weights."""
    weighted_sum = (
        scores.technical_correctness * INTERVIEW_RUBRIC_WEIGHTS["technical_correctness"]
        + scores.conceptual_understanding
        * INTERVIEW_RUBRIC_WEIGHTS["conceptual_understanding"]
        + scores.relevance_to_question * INTERVIEW_RUBRIC_WEIGHTS["relevance_to_question"]
        + scores.clarity_and_communication
        * INTERVIEW_RUBRIC_WEIGHTS["clarity_and_communication"]
        + scores.completeness * INTERVIEW_RUBRIC_WEIGHTS["completeness"]
    )
    return round(weighted_sum / 100)


def _compute_category_averages(answers: list[InterviewAnswer]) -> AnswerComponentScores:
    """Compute average per-category score across answered questions."""
    if not answers:
        return AnswerComponentScores(
            technical_correctness=0,
            conceptual_understanding=0,
            relevance_to_question=0,
            clarity_and_communication=0,
            completeness=0,
        )

    count = len(answers)
    sums = {key: 0 for key in INTERVIEW_RUBRIC_WEIGHTS}
    for ans in answers:
        comp = ans.component_scores_json or {}
        for key in sums:
            sums[key] += int(comp.get(key, 0))

    return AnswerComponentScores(
        technical_correctness=round(sums["technical_correctness"] / count),
        conceptual_understanding=round(sums["conceptual_understanding"] / count),
        relevance_to_question=round(sums["relevance_to_question"] / count),
        clarity_and_communication=round(sums["clarity_and_communication"] / count),
        completeness=round(sums["completeness"] / count),
    )


def _generate_single_question(
    *,
    role: str,
    interview_type: str,
    difficulty: str,
    question_order: int,
    total_questions: int,
    resume_text: str | None,
    job_description: str | None,
    prior_questions: list[InterviewQuestion],
) -> tuple[QuestionGenerationAIOutput, str]:
    """Generate the next single interview question via Gemini."""
    prior_summary = (
        "\n".join(
            f"{q.question_order}. [{q.category}] {q.question_text}"
            for q in prior_questions
        )
        if prior_questions
        else "None yet (this is the opening question)."
    )

    resume_block = (
        f"\n--- CANDIDATE RESUME CONTEXT ---\n{resume_text[:4500]}\n"
        if resume_text
        else "\nNo resume provided.\n"
    )
    jd_block = (
        f"\n--- JOB DESCRIPTION CONTEXT ---\n{job_description[:4500]}\n"
        if job_description
        else "\nNo job description provided.\n"
    )

    user_prompt = (
        f"Role: {role}\n"
        f"Interview Type: {interview_type}\n"
        f"Difficulty: {difficulty}\n"
        f"Generating Question Number: {question_order} of {total_questions}\n\n"
        f"Previously Asked Questions:\n{prior_summary}\n"
        f"{resume_block}"
        f"{jd_block}"
    )

    return generate_structured_json(
        system_prompt=QUESTION_GEN_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_schema=QuestionGenerationAIOutput,
        temperature=0.4,
    )


def _evaluate_single_answer(
    *,
    interview: MockInterview,
    question: InterviewQuestion,
    answer_text: str,
) -> tuple[AnswerEvaluationAIOutput, str]:
    """Evaluate a candidate's submitted answer using Gemini."""
    criteria = question.evaluation_criteria_json or {}
    user_prompt = (
        f"Role: {interview.role}\n"
        f"Interview Type: {interview.interview_type}\n"
        f"Difficulty: {question.difficulty}\n"
        f"Question Category: {question.category}\n"
        f"Question: {question.question_text}\n\n"
        f"Expected Concepts: {json.dumps(criteria.get('expected_concepts', []))}\n"
        f"Internal Grading Guidance: {criteria.get('internal_answer_guidance', '')}\n\n"
        f"--- CANDIDATE ANSWER START ---\n{answer_text}\n--- CANDIDATE ANSWER END ---"
    )

    return generate_structured_json(
        system_prompt=EVALUATION_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_schema=AnswerEvaluationAIOutput,
        temperature=0.2,
    )


def _finalize_interview_report(
    db: Session,
    interview: MockInterview,
    *,
    ended_early: bool,
) -> FinalInterviewReport:
    """Compute final deterministic scores and generate the completion report."""
    questions = sorted(
        interview.questions,
        key=lambda q: (q.question_order, q.id),
    )
    answered_pairs = [(q, q.answer) for q in questions if q.answer is not None]
    answers = [ans for _, ans in answered_pairs]

    answered_count = len(answers)
    remaining_count = max(interview.total_questions - answered_count, 0)
    total_points = sum(ans.overall_score for ans in answers)

    average_answer_score = (
        round(total_points / answered_count) if answered_count > 0 else 0
    )
    # Unanswered questions count as 0 toward overall interview score
    overall_score = round(total_points / interview.total_questions)
    category_averages = _compute_category_averages(answers)

    if answered_count == 0:
        report = FinalInterviewReport(
            overall_score=0,
            average_answer_score=0,
            total_questions=interview.total_questions,
            answered_questions=0,
            remaining_questions=remaining_count,
            ended_early=ended_early,
            rubric_weights=INTERVIEW_RUBRIC_WEIGHTS,
            category_averages=category_averages,
            strongest_areas=[],
            weakest_areas=["No questions were answered in this session."],
            technical_knowledge_assessment=(
                "The interview ended before any answers were submitted, so technical knowledge could not be assessed."
            ),
            communication_assessment=(
                "No candidate responses were submitted during this session."
            ),
            improvement_recommendations=[
                "Complete at least a few questions in a practice session so CareerPilot AI can evaluate your strengths and gaps."
            ],
            suggested_topics_to_revise=[f"Core fundamentals for {interview.role}"],
            recommended_next_practice_steps=[
                f"Start a 5-question {interview.difficulty} {interview.interview_type} interview for {interview.role}."
            ],
        )
    else:
        qa_transcript = [
            {
                "question_order": q.question_order,
                "category": q.category,
                "question": q.question_text,
                "answer_text": ans.answer_text,
                "answer_score": ans.overall_score,
                "component_scores": ans.component_scores_json,
                "missing_or_incorrect": ans.feedback_json.get("missing_or_incorrect", []),
                "explained_correctly": ans.feedback_json.get("explained_correctly", []),
            }
            for q, ans in answered_pairs
        ]

        user_prompt = (
            f"Role: {interview.role}\n"
            f"Interview Type: {interview.interview_type}\n"
            f"Difficulty: {interview.difficulty}\n"
            f"Ended Early: {ended_early}\n"
            f"Questions Answered: {answered_count} of {interview.total_questions}\n"
            f"Average Score on Answered Questions: {average_answer_score}/100\n"
            f"Overall Session Score (unanswered = 0): {overall_score}/100\n\n"
            f"Category Averages: {category_averages.model_dump_json()}\n\n"
            f"Transcript & Per-Answer Evaluations:\n{json.dumps(qa_transcript, indent=2)}"
        )

        ai_summary, _ = generate_structured_json(
            system_prompt=FINAL_REPORT_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            response_schema=FinalReportAIOutput,
            temperature=0.2,
        )

        report = FinalInterviewReport(
            overall_score=overall_score,
            average_answer_score=average_answer_score,
            total_questions=interview.total_questions,
            answered_questions=answered_count,
            remaining_questions=remaining_count,
            ended_early=ended_early,
            rubric_weights=INTERVIEW_RUBRIC_WEIGHTS,
            category_averages=category_averages,
            **ai_summary.model_dump(),
        )

    interview.answered_questions = answered_count
    interview.overall_score = overall_score
    interview.status = "ended_early" if ended_early else "completed"
    interview.final_report_json = report.model_dump()
    interview.completed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(interview)
    return report


def _to_answer_public(ans: InterviewAnswer) -> InterviewAnswerPublic:
    """Convert InterviewAnswer ORM row to public schema."""
    return InterviewAnswerPublic(
        id=ans.id,
        question_id=ans.question_id,
        answer_text=ans.answer_text,
        overall_score=ans.overall_score,
        component_scores=AnswerComponentScores.model_validate(
            ans.component_scores_json
        ),
        evaluation=AnswerEvaluationAIOutput.model_validate(ans.feedback_json),
        created_at=ans.created_at,
    )


def _get_owned_interview(
    db: Session, user_id: int, interview_id: int
) -> MockInterview:
    """Fetch an interview with questions/answers, verifying ownership."""
    interview = (
        db.query(MockInterview)
        .options(
            selectinload(MockInterview.questions).selectinload(
                InterviewQuestion.answer
            )
        )
        .filter(
            MockInterview.id == interview_id,
            MockInterview.user_id == user_id,
        )
        .first()
    )
    if interview is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mock interview session not found.",
        )
    return interview


def start_mock_interview(
    db: Session,
    user_id: int,
    payload: InterviewStartRequest,
) -> MockInterview:
    """Create a mock interview session and generate only its first question."""
    resume_text: str | None = None
    if payload.resume_analysis_id is not None:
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
        resume_text = resume.extracted_text

    first_q, model_used = _generate_single_question(
        role=payload.role,
        interview_type=payload.interview_type,
        difficulty=payload.difficulty,
        question_order=1,
        total_questions=payload.total_questions,
        resume_text=resume_text,
        job_description=payload.job_description,
        prior_questions=[],
    )

    interview = MockInterview(
        user_id=user_id,
        role=payload.role,
        interview_type=payload.interview_type,
        difficulty=payload.difficulty,
        total_questions=payload.total_questions,
        answered_questions=0,
        status="in_progress",
        resume_analysis_id=payload.resume_analysis_id,
        job_description=payload.job_description,
        model_used=model_used,
    )
    db.add(interview)
    db.flush()

    db_question = InterviewQuestion(
        interview_id=interview.id,
        question_order=1,
        question_text=first_q.question_text,
        category=first_q.category[:80],
        difficulty=payload.difficulty,
        optional_hint=first_q.optional_hint,
        evaluation_criteria_json={
            "expected_concepts": first_q.expected_concepts,
            "internal_answer_guidance": first_q.internal_answer_guidance,
        },
    )
    db.add(db_question)
    db.commit()
    return _get_owned_interview(db, user_id, interview.id)


def submit_interview_answer(
    db: Session,
    user_id: int,
    interview_id: int,
    payload: InterviewAnswerSubmitRequest,
) -> InterviewAnswerSubmitResponse:
    """Evaluate the candidate's answer, save it, and generate next question or report."""
    interview = _get_owned_interview(db, user_id, interview_id)

    if interview.status != "in_progress":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This interview session is already completed.",
        )

    ordered_questions = sorted(
        interview.questions,
        key=lambda q: (q.question_order, q.id),
    )
    active_question = next(
        (q for q in ordered_questions if q.answer is None),
        None,
    )
    if active_question is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No unanswered question is active in this interview.",
        )

    if payload.question_id != active_question.id:
        matching_q = next(
            (q for q in ordered_questions if q.id == payload.question_id),
            None,
        )
        if matching_q is not None and matching_q.answer is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This question has already been answered.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid question order. Please answer the current active question.",
        )

    ai_eval, _ = _evaluate_single_answer(
        interview=interview,
        question=active_question,
        answer_text=payload.answer_text,
    )
    answer_score = calculate_weighted_answer_score(ai_eval.component_scores)

    next_question_data: QuestionGenerationAIOutput | None = None
    next_order = active_question.question_order + 1
    is_final_question = active_question.question_order >= interview.total_questions

    if not is_final_question:
        resume_text: str | None = None
        if interview.resume_analysis_id is not None:
            resume = (
                db.query(ResumeAnalysis)
                .filter(
                    ResumeAnalysis.id == interview.resume_analysis_id,
                    ResumeAnalysis.user_id == user_id,
                )
                .first()
            )
            if resume is not None:
                resume_text = resume.extracted_text

        next_question_data, _ = _generate_single_question(
            role=interview.role,
            interview_type=interview.interview_type,
            difficulty=interview.difficulty,
            question_order=next_order,
            total_questions=interview.total_questions,
            resume_text=resume_text,
            job_description=interview.job_description,
            prior_questions=ordered_questions,
        )

    db_answer = InterviewAnswer(
        question_id=active_question.id,
        answer_text=payload.answer_text,
        component_scores_json=ai_eval.component_scores.model_dump(),
        overall_score=answer_score,
        feedback_json=ai_eval.model_dump(),
    )
    db.add(db_answer)
    interview.answered_questions = active_question.question_order

    next_question_row: InterviewQuestion | None = None
    if next_question_data is not None:
        next_question_row = InterviewQuestion(
            interview_id=interview.id,
            question_order=next_order,
            question_text=next_question_data.question_text,
            category=next_question_data.category[:80],
            difficulty=interview.difficulty,
            optional_hint=next_question_data.optional_hint,
            evaluation_criteria_json={
                "expected_concepts": next_question_data.expected_concepts,
                "internal_answer_guidance": next_question_data.internal_answer_guidance,
            },
        )
        db.add(next_question_row)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This question has already been answered.",
        ) from exc

    db.refresh(db_answer)
    if next_question_row is not None:
        db.refresh(next_question_row)

    final_report: FinalInterviewReport | None = None
    if is_final_question:
        refreshed = _get_owned_interview(db, user_id, interview.id)
        final_report = _finalize_interview_report(db, refreshed, ended_early=False)
        interview = refreshed

    return InterviewAnswerSubmitResponse(
        interview_id=interview.id,
        status=interview.status,
        answered_questions=interview.answered_questions,
        total_questions=interview.total_questions,
        evaluation=_to_answer_public(db_answer),
        next_question=(
            InterviewQuestionPublic.model_validate(next_question_row)
            if next_question_row is not None
            else None
        ),
        final_report=final_report,
    )


def finish_mock_interview(
    db: Session,
    user_id: int,
    interview_id: int,
) -> MockInterview:
    """End an interview early (or return an already completed interview report)."""
    interview = _get_owned_interview(db, user_id, interview_id)
    if interview.status != "in_progress":
        return interview

    answered_count = sum(1 for q in interview.questions if q.answer is not None)
    ended_early = answered_count < interview.total_questions
    _finalize_interview_report(db, interview, ended_early=ended_early)
    return _get_owned_interview(db, user_id, interview_id)


def to_interview_detail(interview: MockInterview) -> InterviewDetailResponse:
    """Convert MockInterview ORM object into a public detail response without leaking internal guidance."""
    ordered_questions = sorted(
        interview.questions,
        key=lambda q: (q.question_order, q.id),
    )

    current_question: InterviewQuestionPublic | None = None
    if interview.status == "in_progress":
        active = next((q for q in ordered_questions if q.answer is None), None)
        if active is not None:
            current_question = InterviewQuestionPublic.model_validate(active)

    review_questions: list[InterviewQuestionReview] = []
    for q in ordered_questions:
        # Only return answered questions in review so future/unanswered guidance is never exposed
        if q.answer is not None or interview.status != "in_progress":
            review_questions.append(
                InterviewQuestionReview(
                    id=q.id,
                    question_order=q.question_order,
                    question_text=q.question_text,
                    category=q.category,
                    difficulty=q.difficulty,
                    optional_hint=q.optional_hint,
                    answer=_to_answer_public(q.answer) if q.answer is not None else None,
                )
            )

    final_report = (
        FinalInterviewReport.model_validate(interview.final_report_json)
        if interview.final_report_json is not None
        else None
    )

    return InterviewDetailResponse(
        id=interview.id,
        role=interview.role,
        interview_type=interview.interview_type,
        difficulty=interview.difficulty,
        total_questions=interview.total_questions,
        answered_questions=interview.answered_questions,
        overall_score=interview.overall_score,
        status=interview.status,
        resume_analysis_id=interview.resume_analysis_id,
        model_used=interview.model_used,
        created_at=interview.created_at,
        completed_at=interview.completed_at,
        job_description=interview.job_description,
        rubric_weights=INTERVIEW_RUBRIC_WEIGHTS,
        current_question=current_question,
        questions=review_questions,
        final_report=final_report,
    )
