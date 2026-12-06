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
  Loader2,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { fetchInterviewDetail, getApiErrorMessage } from '../api/client'
import { AppHeader } from '../components/AppHeader'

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

function getScoreTone(score) {
  if (score >= 75) {
    return {
      text: 'text-emerald-400',
      bar: 'bg-emerald-500',
      badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    }
  }
  if (score >= 50) {
    return {
      text: 'text-amber-400',
      bar: 'bg-amber-500',
      badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    }
  }
  return {
    text: 'text-rose-400',
    bar: 'bg-rose-500',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  }
}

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
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <AppHeader subtitle="Interview Report" />
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-5 py-3 text-sm text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
            <span>Loading interview report...</span>
          </div>
        </div>
      </div>
    )
  }

  if (!detail || !detail.final_report) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <AppHeader subtitle="Interview Report" />
        <main className="mx-auto max-w-4xl px-6 py-12">
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
            <p>{errorMessage || 'Interview report is unavailable.'}</p>
            <Link
              to="/mock-interviews?tab=history"
              className="mt-4 inline-block font-semibold text-indigo-300 hover:underline"
            >
              Back to Interview History
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const report = detail.final_report
  const overallTone = getScoreTone(report.overall_score)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="Interview Report" />

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/mock-interviews?tab=history"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Interview History</span>
          </Link>

          <Link
            to="/mock-interviews"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Start New Interview</span>
          </Link>
        </div>

        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    report.ended_early
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  }`}
                >
                  {report.ended_early ? 'Ended Early' : 'Completed'}
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                  {detail.interview_type} • {detail.difficulty}
                </span>
                <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs text-indigo-300">
                  {detail.model_used}
                </span>
              </div>
              <h1 className="mt-2.5 text-2xl font-bold text-white">
                {detail.role} — Interview Report
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Answered {report.answered_questions} of {report.total_questions}{' '}
                questions
                {report.ended_early
                  ? ` (${report.remaining_questions} remaining unanswered, scored as 0 in overall score)`
                  : ''}
              </p>
            </div>

            <div className="flex gap-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-center">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Overall Score
                </p>
                <p className={`mt-1 text-2xl font-bold ${overallTone.text}`}>
                  {report.overall_score}/100
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-center">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Avg Answered
                </p>
                <p className="mt-1 text-2xl font-bold text-indigo-300">
                  {report.average_answer_score}/100
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full ${overallTone.bar}`}
              style={{ width: `${report.overall_score}%` }}
            />
          </div>
        </section>

        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="mb-4 text-base font-semibold text-white">
            Category-Wise Average Scoring
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {CATEGORY_LABELS.map(({ key, label }) => {
              const score = report.category_averages?.[key] ?? 0
              const tone = getScoreTone(score)
              return (
                <div key={key}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">{label}</span>
                    <span className={`font-semibold ${tone.text}`}>
                      {score}/100
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${tone.bar}`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <div className="mb-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="mb-2 text-sm font-semibold text-white">
              Technical Knowledge Assessment
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              {report.technical_knowledge_assessment}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="mb-2 text-sm font-semibold text-white">
              Communication Assessment
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              {report.communication_assessment}
            </p>
          </div>
        </div>

        <div className="mb-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Strongest Areas
            </h3>
            <ul className="space-y-1.5 text-sm text-slate-300">
              {report.strongest_areas?.map((item, idx) => (
                <li key={`str-${idx}`}>• {item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-300">
              <AlertCircle className="h-4 w-4" />
              Weakest Areas
            </h3>
            <ul className="space-y-1.5 text-sm text-slate-300">
              {report.weakest_areas?.map((item, idx) => (
                <li key={`weak-${idx}`}>• {item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mb-8 grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Lightbulb className="h-4 w-4 text-indigo-400" />
              Improvement Recommendations
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
              {report.improvement_recommendations?.map((item, idx) => (
                <li key={`rec-${idx}`}>• {item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <BookOpen className="h-4 w-4 text-indigo-400" />
              Topics to Revise
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
              {report.suggested_topics_to_revise?.map((item, idx) => (
                <li key={`top-${idx}`}>• {item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Compass className="h-4 w-4 text-indigo-400" />
              Next Practice Steps
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
              {report.recommended_next_practice_steps?.map((item, idx) => (
                <li key={`step-${idx}`}>• {item}</li>
              ))}
            </ul>
          </div>
        </div>

        <section>
          <h2 className="mb-4 text-base font-semibold text-white">
            Question-by-Question Review
          </h2>
          <div className="space-y-5">
            {detail.questions.map((q) => {
              const ans = q.answer
              const tone = ans ? getScoreTone(ans.overall_score) : null
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                        Question {q.question_order} • {q.category}
                      </span>
                      <h3 className="mt-1 text-base font-semibold text-white">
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
                      <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-400">
                        Not Answered
                      </span>
                    )}
                  </div>

                  {ans && (
                    <div className="mt-4 space-y-4 border-t border-slate-800 pt-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Your Submitted Answer
                        </p>
                        <p className="mt-1.5 rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-sm text-slate-200">
                          {ans.answer_text}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          AI Evaluation
                        </p>
                        <p className="mt-1 text-sm text-slate-300">
                          {ans.evaluation.technical_correctness_feedback}
                        </p>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Explained Correctly
                          </p>
                          <ul className="space-y-1 text-xs text-slate-300">
                            {ans.evaluation.explained_correctly?.map(
                              (item, idx) => (
                                <li key={`q-${q.id}-ok-${idx}`}>• {item}</li>
                              )
                            )}
                          </ul>
                        </div>

                        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5">
                          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                            <XCircle className="h-3.5 w-3.5" />
                            Missing or Incorrect
                          </p>
                          <ul className="space-y-1 text-xs text-slate-300">
                            {ans.evaluation.missing_or_incorrect?.map(
                              (item, idx) => (
                                <li key={`q-${q.id}-miss-${idx}`}>• {item}</li>
                              )
                            )}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                          <Sparkles className="h-3.5 w-3.5" />
                          Educational Suggested Improved Answer (Not Your
                          Submission)
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                          {ans.evaluation.suggested_improved_answer}
                        </p>
                        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-400">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{ans.evaluation.strong_answer_explanation}</span>
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
