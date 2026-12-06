import { useState } from 'react'
import { Bot, ChevronDown, ChevronUp, User as UserIcon } from 'lucide-react'
import { Card } from '../ui/PagePrimitives'
import { getScoreTone } from '../ui/themeTones'
import { formatDifficultyLabel, getTurnTypeMeta } from './interviewLabels'

export function ConversationThread({ turns = [] }) {
  const [expandedMap, setExpandedMap] = useState({})

  if (!turns || turns.length === 0) return null

  const toggleFeedback = (questionId) => {
    setExpandedMap((prev) => ({ ...prev, [questionId]: !prev[questionId] }))
  }

  return (
    <Card className="mb-6" padding="p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Conversation History ({turns.length} completed turn
          {turns.length === 1 ? '' : 's'})
        </h2>
      </div>

      <div className="space-y-4">
        {turns.map((turn) => {
          const turnMeta = getTurnTypeMeta(turn.turn_type)
          const ans = turn.answer
          const tone = ans ? getScoreTone(ans.overall_score) : null
          const isOpen = Boolean(expandedMap[turn.id])

          return (
            <div key={`thread-turn-${turn.id}`} className="space-y-2.5">
              {/* Interviewer message */}
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="cp-card-subtle min-w-0 flex-1 p-3.5">
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[var(--text-primary)]">
                      Q{turn.question_order} • {turn.category}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${turnMeta.badgeClass}`}
                    >
                      {turnMeta.label}
                    </span>
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                      {formatDifficultyLabel(turn.difficulty)}
                    </span>
                  </div>

                  {turn.interviewer_transition && (
                    <p className="mb-1.5 text-xs italic text-[var(--text-muted)]">
                      {turn.interviewer_transition}
                    </p>
                  )}

                  <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                    {turn.question_text}
                  </p>
                </div>
              </div>

              {/* Candidate answer */}
              {ans && (
                <div className="flex items-start justify-end gap-3">
                  <div className="min-w-0 max-w-[90%] rounded-2xl border border-indigo-500/25 bg-[var(--accent-soft)] p-3.5">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap text-[var(--text-primary)]">
                      {ans.answer_text}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-indigo-500/15 pt-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${tone.badge}`}
                      >
                        Score: {ans.overall_score}/100
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleFeedback(turn.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        <span>
                          {isOpen ? 'Hide Feedback' : 'View Turn Feedback'}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {isOpen && ans.evaluation && (
                      <div className="mt-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
                        <p className="font-semibold text-[var(--text-primary)]">
                          Evaluation Notes:
                        </p>
                        <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                          {ans.evaluation.technical_correctness_feedback}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <UserIcon className="h-4 w-4" />
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}
