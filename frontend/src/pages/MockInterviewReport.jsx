import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Compass,
  Info,
  Lightbulb,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { fetchInterviewDetail, getApiErrorMessage } from '../api/client'
import { WorkspaceShell } from '../components/WorkspaceShell'
import {
  formatDifficultyLabel,
  getTurnTypeMeta,
} from '../components/interview/interviewLabels'
import { ScoreBarChart, ScoreRing } from '../components/ui/DataVisuals'
import { Card, LoadingState } from '../components/ui/PagePrimitives'
import { getScoreTone } from '../components/ui/themeTones'

const CATEGORY_LABELS = [
  { key: 'technical_correctness', label: 'Technical Correctness (35%)' },
  {
    key: 'conceptual_understanding',
    label: 'Conceptual Understanding (25%)',
  },
  { key: 'relevance_to_question', label: 'Relevance to Question (15%)' },
  {
    key: 'clarity_and_communication',
    label: 'Clarity & Communication (15%)',
  },
  { key: 'completeness', label: 'Completeness (10%)' },
]

export function MockInterviewReport() {
  const { interviewId } = useParams()
  const navigate = useNavigate()

  const [detail, setDetail] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    fetchInterviewDetail(interviewId)
      .then((res) => {
        if (!active) return
        if (res.status === 'in_progress') {
          navigate(`/mock-interviews/${interviewId}/live`, { replace: true })
          return
        }
        setDetail(res)
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load interview report.')
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [interviewId, navigate])

  if (isLoading) {
    return (
      <WorkspaceShell subtitle="Interview Report" maxWidthClass="max-w-5xl">
        <LoadingState message="Loading interview report..." minHeight="min-h-[60vh]" />
      </WorkspaceShell>
    )
  }

  if (!detail || !detail.final_report) {
    return (
      <WorkspaceShell subtitle="Interview Report" maxWidthClass="max-w-5xl">
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700 dark:text-rose-200">
          <p>{errorMessage || 'Interview report is unavailable.'}</p>
          <Link
            to="/mock-interviews?tab=history"
            className="mt-4 inline-block font-semibold text-[var(--accent-text)] hover:underline"
          >
            Back to Interview History
          </Link>
        </div>
      </WorkspaceShell>
    )
  }

  const report = detail.final_report
  const overallTone = getScoreTone(report.overall_score)
  const categoryItems = CATEGORY_LABELS.map(({ key, label }) => ({
    key,
    label,
    score: report.category_averages?.[key] ?? 0,
  }))

  return (
    <WorkspaceShell subtitle="Interview Report" maxWidthClass="max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/mock-interviews?tab=history"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Interview History</span>
        </Link>

        <Link
          to="/mock-interviews"
          className="cp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Start New Interview</span>
        </Link>
      </div>

      <Card className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  report.ended_early
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {report.ended_early ? 'Ended Early' : 'Completed'}
              </span>
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                {detail.interview_type} • {detail.difficulty}
              </span>
              <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                {detail.model_used}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold text-[var(--text-primary)]">
              {detail.role} — Interview Report
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Answered {report.answered_questions} of {report.total_questions}{' '}
              questions
              {report.ended_early
                ? ` (${report.remaining_questions} remaining unanswered, scored as 0 in overall score)`
                : ''}
            </p>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
              <div
                className={`h-full rounded-full ${overallTone.bar}`}
                style={{ width: `${report.overall_score}%` }}
              />
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div className="cp-card-subtle flex items-center justify-center px-4 py-2.5">
              <ScoreRing
                score={report.overall_score}
                label="Overall"
                size={92}
                strokeWidth={8}
              />
            </div>
            <div className="cp-card-subtle px-4 py-3 text-center">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Avg Answered
              </p>
              <p className="mt-1 text-2xl font-bold text-[var(--accent-text)]">
                {report.average_answer_score}/100
              </p>
            </div>
          </div>
        </div>
      </Card>

      <Card className="mb-6">
        <h2 className="mb-4 text-base font-bold text-[var(--text-primary)]">
          Category-Wise Average Scoring
        </h2>
        <ScoreBarChart items={categoryItems} />
      </Card>

      {(report.primary_questions_count !== null ||
        report.follow_up_questions_count !== null ||
        report.conversational_summary) && (
        <Card className="mb-6" padding="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Conversational Depth &amp; Adaptive Flow
            </h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-semibold text-[var(--text-secondary)]">
                Primary: {report.primary_questions_count ?? 0}
              </span>
              <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent-text)]">
                Follow-Ups: {report.follow_up_questions_count ?? 0}
              </span>
            </div>
          </div>

          {report.difficulty_progression?.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-[var(--text-muted)]">
                Difficulty Progression:
              </span>
              {report.difficulty_progression.map((lvl, idx) => (
                <span
                  key={`diff-${idx}`}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--text-secondary)]"
                >
                  Q{idx + 1}: {formatDifficultyLabel(lvl)}
                </span>
              ))}
            </div>
          )}

          {report.conversational_summary && (
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {report.conversational_summary}
            </p>
          )}
        </Card>
      )}

      <div className="mb-6 grid gap-5 md:grid-cols-2">
        <Card padding="p-5">
          <h3 className="mb-2 text-sm font-bold text-[var(--text-primary)]">
            Technical Knowledge Assessment
          </h3>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            {report.technical_knowledge_assessment}
          </p>
        </Card>
        <Card padding="p-5">
          <h3 className="mb-2 text-sm font-bold text-[var(--text-primary)]">
            Communication Assessment
          </h3>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            {report.communication_assessment}
          </p>
        </Card>
      </div>

      <div className="mb-6 grid gap-5 md:grid-cols-2">
        <Card padding="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Strongest Areas
          </h3>
          <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
            {report.strongest_areas?.map((item, idx) => (
              <li key={`str-${idx}`}>• {item}</li>
            ))}
          </ul>
        </Card>

        <Card padding="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-300">
            <AlertCircle className="h-4 w-4" />
            Weakest Areas
          </h3>
          <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
            {report.weakest_areas?.map((item, idx) => (
              <li key={`weak-${idx}`}>• {item}</li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mb-8 grid gap-5 md:grid-cols-3">
        <Card padding="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <Lightbulb className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            Improvement Recommendations
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {report.improvement_recommendations?.map((item, idx) => (
              <li key={`rec-${idx}`}>• {item}</li>
            ))}
          </ul>
        </Card>

        <Card padding="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <BookOpen className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            Topics to Revise
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {report.suggested_topics_to_revise?.map((item, idx) => (
              <li key={`top-${idx}`}>• {item}</li>
            ))}
          </ul>
        </Card>

        <Card padding="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <Compass className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            Next Practice Steps
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {report.recommended_next_practice_steps?.map((item, idx) => (
              <li key={`step-${idx}`}>• {item}</li>
            ))}
          </ul>
        </Card>
      </div>

      <section>
        <h2 className="mb-4 text-base font-bold text-[var(--text-primary)]">
          Question-by-Question Review
        </h2>
        <div className="space-y-5">
          {detail.questions.map((q) => {
            const ans = q.answer
            const tone = ans ? getScoreTone(ans.overall_score) : null
            return (
              <Card key={q.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">
                        Question {q.question_order} • {q.category}
                      </span>
                      {q.turn_type && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            getTurnTypeMeta(q.turn_type).badgeClass
                          }`}
                        >
                          {getTurnTypeMeta(q.turn_type).label}
                        </span>
                      )}
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                        {formatDifficultyLabel(q.difficulty)}
                      </span>
                    </div>
                    {q.interviewer_transition && (
                      <p className="mt-1.5 text-xs italic text-[var(--text-muted)]">
                        Interviewer transition: &ldquo;{q.interviewer_transition}&rdquo;
                      </p>
                    )}
                    <h3 className="mt-1 text-base font-semibold text-[var(--text-primary)]">
                      {q.question_text}
                    </h3>
                  </div>

                  {ans ? (
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-bold ${tone.badge}`}
                    >
                      {ans.overall_score}/100
                    </span>
                  ) : (
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]">
                      Not Answered
                    </span>
                  )}
                </div>

                {ans && (
                  <div className="mt-4 space-y-4 border-t border-[var(--border-subtle)] pt-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Your Submitted Answer
                      </p>
                      <p className="cp-card-subtle mt-1.5 p-3.5 text-sm leading-relaxed text-[var(--text-primary)]">
                        {ans.answer_text}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        AI Evaluation
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {ans.evaluation.technical_correctness_feedback}
                      </p>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Explained Correctly
                        </p>
                        <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                          {ans.evaluation.explained_correctly?.map(
                            (item, idx) => (
                              <li key={`q-${q.id}-ok-${idx}`}>• {item}</li>
                            )
                          )}
                        </ul>
                      </div>

                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
                        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                          <XCircle className="h-3.5 w-3.5" />
                          Missing or Incorrect
                        </p>
                        <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                          {ans.evaluation.missing_or_incorrect?.map(
                            (item, idx) => (
                              <li key={`q-${q.id}-miss-${idx}`}>• {item}</li>
                            )
                          )}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-xl border border-indigo-500/25 bg-[var(--accent-soft)] p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)]">
                        <Sparkles className="h-3.5 w-3.5" />
                        Educational Suggested Improved Answer (Not Your
                        Submission)
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
                        {ans.evaluation.suggested_improved_answer}
                      </p>
                      <p className="mt-2 flex items-start gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{ans.evaluation.strong_answer_explanation}</span>
                      </p>
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </section>
    </WorkspaceShell>
  )
}
