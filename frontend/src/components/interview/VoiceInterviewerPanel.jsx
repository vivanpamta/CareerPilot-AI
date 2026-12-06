import { Bot, HelpCircle, Lightbulb, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { Card } from '../ui/PagePrimitives'
import { AudioWaveform } from './AudioWaveform'
import { formatDifficultyLabel, getTurnTypeMeta } from './interviewLabels'

export function VoiceInterviewerPanel({
  question,
  isSpeaking,
  isListening,
  isSubmitting,
  ttsSupported,
  selectedVoiceName,
  speechNotice,
  showHint,
  onToggleHint,
  onReplayQuestion,
  onStopSpeaking,
}) {
  let stateLabel = 'Ready for Your Answer'
  let statePillClass =
    'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
  let ringClass = 'ring-2 ring-indigo-500/20'

  if (isSubmitting) {
    stateLabel = 'Evaluating Answer...'
    statePillClass =
      'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
    ringClass = 'ring-2 ring-amber-500/30'
  } else if (isSpeaking) {
    stateLabel = 'AI Speaking Question'
    statePillClass =
      'border-indigo-500/30 bg-[var(--accent-soft)] text-[var(--accent-text)]'
    ringClass = 'ring-4 ring-indigo-500/30 animate-pulse'
  } else if (isListening) {
    stateLabel = 'Listening to Candidate'
    statePillClass =
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
    ringClass = 'ring-4 ring-emerald-500/30 animate-pulse'
  }

  const waveformMode = isSpeaking
    ? 'speaking'
    : isListening
      ? 'listening'
      : 'idle'

  return (
    <Card className="mb-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border-subtle)] pb-5">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md transition ${ringClass}`}
            >
              <Bot className="h-7 w-7" />
            </div>
            {(isSpeaking || isListening) && (
              <span
                className={`absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full border-2 border-[var(--bg-surface)] ${
                  isListening ? 'bg-emerald-500' : 'bg-indigo-500'
                }`}
              />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[var(--text-primary)]">
                CareerPilot AI Interviewer
              </span>
              <span
                data-testid="voice-interviewer-status"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statePillClass}`}
              >
                {stateLabel}
              </span>
            </div>
            <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
              Voice: {ttsSupported ? selectedVoiceName : 'Browser TTS unavailable'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="cp-card-subtle px-3.5 py-1.5">
            <AudioWaveform mode={waveformMode} />
          </div>

          {ttsSupported && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onReplayQuestion}
                disabled={isSubmitting}
                className="cp-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                <span>Replay Question</span>
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  aria-label="Stop question audio"
                  className="cp-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs text-rose-600 dark:text-rose-300"
                >
                  <VolumeX className="h-3.5 w-3.5" />
                  <span>Mute</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {speechNotice && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          <Volume2 className="h-4 w-4 shrink-0" />
          <span>{speechNotice}</span>
        </div>
      )}

      <div className="mt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
              Category: {question.category}
            </span>
            {question.turn_type && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  getTurnTypeMeta(question.turn_type).badgeClass
                }`}
              >
                {getTurnTypeMeta(question.turn_type).label}
              </span>
            )}
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
              {formatDifficultyLabel(question.difficulty)}
            </span>
          </div>

          {question.optional_hint && (
            <button
              type="button"
              onClick={onToggleHint}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{showHint ? 'Hide Hint' : 'Need a Hint?'}</span>
            </button>
          )}
        </div>

        {question.interviewer_transition && (
          <div
            data-testid="voice-interviewer-transition"
            className="mb-3 rounded-xl border border-indigo-500/20 bg-[var(--accent-soft)] px-3.5 py-2.5 text-sm italic text-[var(--text-secondary)]"
          >
            &ldquo;{question.interviewer_transition}&rdquo;
          </div>
        )}

        <h2 className="text-lg font-semibold leading-relaxed text-[var(--text-primary)] sm:text-xl">
          {question.question_text}
        </h2>

        {showHint && question.optional_hint && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-indigo-500/25 bg-[var(--accent-soft)] p-3.5 text-xs text-[var(--text-secondary)]">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500 dark:text-indigo-400" />
            <span>{question.optional_hint}</span>
          </div>
        )}
      </div>
    </Card>
  )
}
