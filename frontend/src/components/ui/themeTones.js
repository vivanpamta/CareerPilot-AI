export function getScoreTone(score, labels = {}) {
  const {
    high = 'Strong',
    medium = 'Moderate',
    low = 'Needs Work',
    pending = 'Pending',
  } = labels

  if (score === null || score === undefined) {
    return {
      text: 'text-[var(--text-muted)]',
      bar: 'bg-slate-400 dark:bg-slate-600',
      stroke: '#64748b',
      badge:
        'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
      label: pending,
    }
  }
  if (score >= 75) {
    return {
      text: 'text-emerald-600 dark:text-emerald-400',
      bar: 'bg-emerald-500',
      stroke: '#10b981',
      badge:
        'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      label: high,
    }
  }
  if (score >= 50) {
    return {
      text: 'text-amber-600 dark:text-amber-400',
      bar: 'bg-amber-500',
      stroke: '#f59e0b',
      badge:
        'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      label: medium,
    }
  }
  return {
    text: 'text-rose-600 dark:text-rose-400',
    bar: 'bg-rose-500',
    stroke: '#f43f5e',
    badge:
      'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    label: low,
  }
}

export function getPriorityTone(priority) {
  if (priority === 'High') {
    return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
  }
  if (priority === 'Medium') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
  }
  return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
}
