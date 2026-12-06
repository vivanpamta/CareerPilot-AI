import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Flag,
  HelpCircle,
  Info,
  Lightbulb,
  Loader2,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react'
import {
  fetchInterviewDetail,
  finishMockInterview,
  getApiErrorMessage,
  submitInterviewAnswer,
} from '../api/client'
import { AppHeader } from '../components/AppHeader'

const RUBRIC_LABELS = [
  { key: 'technical_correctness', label: 'Technical Correctness', weight: 35 },
  {
    key: 'conceptual_understanding',
    label: 'Conceptual Understanding',
    weight: 25,
  },
  { key: 'relevance_to_question', label: 'Relevance to Question', weight: 15 },
  {
    key: 'clarity_and_communication',
    label: 'Clarity & Communication',
    weight: 15,
  },
  { key: 'completeness', label: 'Completeness', weight: 10 },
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

export function MockInterviewLive() {
  const { interviewId } = useParams()
  const navigate = useNavigate()

  const [session, setSession] = useState(null)
  const [currentQuestion, setCurrentQuestion] = useState(null)
  const [answerText, setAnswerText] = useState('')
  const [showHint, setShowHint] = useState(false)

  const [submittedEval, setSubmittedEval] = useState(null)
  const [pendingNextQuestion, setPendingNextQuestion] = useState(null)
  const [isSessionComplete, setIsSessionComplete] = useState(false)

  const [confirmEndEarly, setConfirmEndEarly] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isFinishing, setIsFinishing] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    fetchInterviewDetail(interviewId)
      .then((detail) => {
        if (!active) return
        if (detail.status !== 'in_progress') {
          navigate(`/mock-interviews/${interviewId}/report`, { replace: true })
          return
        }
        setSession(detail)
        setCurrentQuestion(detail.current_question)
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Could not load interview session.')
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [interviewId, navigate])

  const handleSubmitAnswer = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    const cleaned = answerText.trim()
    if (!cleaned) {
      setErrorMessage('Please enter your answer before submitting.')
      return
    }
    if (!currentQuestion) return

    setIsSubmitting(true)
    try {
      const res = await submitInterviewAnswer(interviewId, {
        questionId: currentQuestion.id,
        answerText: cleaned,
      })

      setSubmittedEval(res.evaluation)
      setPendingNextQuestion(res.next_question)
      setIsSessionComplete(res.status !== 'in_progress')
      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: res.status,
              answered_questions: res.answered_questions,
            }
          : prev
      )
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to evaluate your answer.')
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleProceed = () => {
    if (isSessionComplete) {
      navigate(`/mock-interviews/${interviewId}/report`, { replace: true })
      return
    }
    setCurrentQuestion(pendingNextQuestion)
    setPendingNextQuestion(null)
    setSubmittedEval(null)
    setAnswerText('')
    setShowHint(false)
    setErrorMessage('')
  }

  const handleFinishEarly = async () => {
    setErrorMessage('')
    setIsFinishing(true)
    try {
      await finishMockInterview(interviewId)
      navigate(`/mock-interviews/${interviewId}/report`, { replace: true })
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not end interview cleanly.')
      )
      setIsFinishing(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <AppHeader subtitle="Live Mock Interview" />
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-5 py-3 text-sm text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
            <span>Loading interview session...</span>
          </div>
        </div>
      </div>
    )
  }

  if (!session || !currentQuestion) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <AppHeader subtitle="Live Mock Interview" />
        <main className="mx-auto max-w-3xl px-6 py-12">
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
            <p>{errorMessage || 'Interview session could not be loaded.'}</p>
            <Link
              to="/mock-interviews"
              className="mt-4 inline-block font-semibold text-indigo-300 hover:underline"
            >
              Back to Mock Interviews
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const progressPct = Math.round(
    (session.answered_questions / session.total_questions) * 100
  )
  const evalTone = submittedEval
    ? getScoreTone(submittedEval.overall_score)
    : null

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="Live Mock Interview" />

      <main className="mx-auto max-w-4xl px-6 py-8">
        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                  {session.interview_type}
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                  {session.difficulty}
                </span>
              </div>
              <h1 className="mt-2 text-xl font-bold text-white">
                {session.role}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold text-white">
                  Question {currentQuestion.question_order} of{' '}
                  {session.total_questions}
                </p>
                <p className="text-xs text-slate-400">
                  {session.answered_questions} answered ({progressPct}%)
                </p>
              </div>

              {!isSessionComplete && (
                <button
                  type="button"
                  onClick={() => setConfirmEndEarly(true)}
                  disabled={isSubmitting || isFinishing}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>End Interview</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {confirmEndEarly && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <span>
                End this interview early and generate your final report based on{' '}
                {session.answered_questions} answered question(s)?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmEndEarly(false)}
                  disabled={isFinishing}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-800"
                >
                  Continue Interview
                </button>
                <button
                  type="button"
                  onClick={handleFinishEarly}
                  disabled={isFinishing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                >
                  {isFinishing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Finalizing...</span>
                    </>
                  ) : (
                    <span>Confirm End Interview</span>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-0.5 text-xs font-medium text-slate-300">
              Category: {currentQuestion.category}
            </span>

            {currentQuestion.optional_hint && !submittedEval && (
              <button
                type="button"
                onClick={() => setShowHint((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{showHint ? 'Hide Hint' : 'Need a Hint?'}</span>
              </button>
            )}
          </div>

          <h2 className="text-lg font-semibold leading-relaxed text-white sm:text-xl">
            {currentQuestion.question_text}
          </h2>

          {showHint && currentQuestion.optional_hint && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-xs text-indigo-200">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
              <span>{currentQuestion.optional_hint}</span>
            </div>
          )}
        </section>

        {!submittedEval ? (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <form onSubmit={handleSubmitAnswer} noValidate>
              <label
                htmlFor="candidate-answer-input"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Your Answer
              </label>
              <textarea
                id="candidate-answer-input"
                rows={7}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                disabled={isSubmitting}
                placeholder="Explain your thought process clearly with examples..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm leading-relaxed text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-slate-400">
                  {answerText.trim().length} characters
                </span>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Evaluating Answer...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Submit Answer</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Answer Evaluation
                </span>
                <h3 className="mt-1 text-lg font-bold text-white">
                  Feedback for Question {currentQuestion.question_order}
                </h3>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-center">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Answer Score
                </p>
                <p className={`text-2xl font-bold ${evalTone.text}`}>
                  {submittedEval.overall_score}/100
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {RUBRIC_LABELS.map(({ key, label, weight }) => {
                const score = submittedEval.component_scores?.[key] ?? 0
                const tone = getScoreTone(score)
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                  >
                    <p className="text-[11px] text-slate-400">
                      {label} ({weight}%)
                    </p>
                    <p className={`mt-1 text-base font-bold ${tone.text}`}>
                      {score}/100
                    </p>
                  </div>
                )
              })}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Technical Correctness Feedback
              </h4>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                {submittedEval.evaluation.technical_correctness_feedback}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Explained Correctly
                </h4>
                {submittedEval.evaluation.explained_correctly?.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {submittedEval.evaluation.explained_correctly.map(
                      (item, idx) => (
                        <li key={`ok-${idx}`}>• {item}</li>
                      )
                    )}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">
                    No fully accurate points identified.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-300">
                  <XCircle className="h-4 w-4" />
                  Missing or Incorrect
                </h4>
                {submittedEval.evaluation.missing_or_incorrect?.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {submittedEval.evaluation.missing_or_incorrect.map(
                      (item, idx) => (
                        <li key={`miss-${idx}`}>• {item}</li>
                      )
                    )}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">
                    No major missing points flagged.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                <Info className="h-4 w-4" />
                <span>
                  Educational Suggested Improved Answer (Not Your Submission)
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {submittedEval.evaluation.suggested_improved_answer}
              </p>
              <p className="mt-2 border-t border-indigo-500/20 pt-2 text-xs text-slate-400">
                <strong className="text-slate-300">
                  What a strong answer contains:
                </strong>{' '}
                {submittedEval.evaluation.strong_answer_explanation}
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleProceed}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                <span>
                  {isSessionComplete
                    ? 'View Final Interview Report'
                    : 'Next Question'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
