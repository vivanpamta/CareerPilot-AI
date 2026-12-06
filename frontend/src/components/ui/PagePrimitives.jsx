import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { getScoreTone } from './themeTones'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions = null,
  className = '',
}) {
  return (
    <div
      className={`mb-6 flex flex-wrap items-start justify-between gap-4 ${className}`}
    >
      <div className="min-w-0">
        {eyebrow && (
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[var(--accent-text)]">
            {eyebrow}
          </span>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2.5">{actions}</div>}
    </div>
  )
}

export function Card({ children, className = '', padding = 'p-6' }) {
  return <section className={`cp-card ${padding} ${className}`}>{children}</section>
}

export function AlertBanner({ type = 'error', message, className = '' }) {
  if (!message) return null
  const isError = type === 'error'
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`mb-6 flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
        isError
          ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      } ${className}`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span className="min-w-0 break-words">{message}</span>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action = null,
  className = '',
}) {
  return (
    <div
      className={`flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/70 p-8 text-center ${className}`}
    >
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h2 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
        {title}
      </h2>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function LoadingState({ message = 'Loading workspace...', minHeight = 'min-h-[45vh]' }) {
  return (
    <div className={`flex ${minHeight} items-center justify-center`}>
      <div className="cp-card flex items-center gap-3 px-5 py-3.5 text-sm font-medium text-[var(--text-secondary)]">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-500 dark:text-indigo-400" />
        <span>{message}</span>
      </div>
    </div>
  )
}

export function MetricBar({
  label,
  sublabel = '',
  score,
  helperText = '',
  showPending = false,
}) {
  const isAvailable = score !== null && score !== undefined
  const tone = getScoreTone(isAvailable ? score : null)
  const clamped = isAvailable ? Math.max(0, Math.min(100, score)) : 0

  return (
    <div className="cp-card-subtle p-3.5">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="min-w-0 font-semibold text-[var(--text-primary)]">
          {label}{' '}
          {sublabel && (
            <span className="font-normal text-[var(--text-muted)]">
              {sublabel}
            </span>
          )}
        </span>
        <span className={`shrink-0 font-bold ${tone.text}`}>
          {isAvailable ? `${score}/100` : showPending ? 'Pending' : '0/100'}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {helperText && (
        <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
          {helperText}
        </p>
      )}
    </div>
  )
}
