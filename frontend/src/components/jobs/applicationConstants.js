export const APPLICATION_STATUS_LIST = [
  {
    value: 'saved',
    label: 'Saved',
    badgeClass:
      'border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    barClass: 'bg-slate-500',
  },
  {
    value: 'applied',
    label: 'Applied',
    badgeClass:
      'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    barClass: 'bg-blue-500',
  },
  {
    value: 'screening',
    label: 'Screening',
    badgeClass:
      'border-indigo-500/30 bg-[var(--accent-soft)] text-[var(--accent-text)]',
    barClass: 'bg-indigo-500',
  },
  {
    value: 'interviewing',
    label: 'Interviewing',
    badgeClass:
      'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
    barClass: 'bg-violet-500',
  },
  {
    value: 'offer',
    label: 'Offer',
    badgeClass:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    barClass: 'bg-emerald-500',
  },
  {
    value: 'rejected',
    label: 'Rejected',
    badgeClass:
      'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    barClass: 'bg-rose-500',
  },
  {
    value: 'withdrawn',
    label: 'Withdrawn',
    badgeClass:
      'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    barClass: 'bg-amber-500',
  },
]

export const APPLICATION_PRIORITY_LIST = [
  {
    value: 'low',
    label: 'Low',
    badgeClass:
      'border-slate-500/25 bg-slate-500/10 text-slate-600 dark:text-slate-300',
  },
  {
    value: 'medium',
    label: 'Medium',
    badgeClass:
      'border-indigo-500/30 bg-[var(--accent-soft)] text-[var(--accent-text)]',
  },
  {
    value: 'high',
    label: 'High',
    badgeClass:
      'border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
]

export const WORK_MODE_OPTIONS = [
  { value: '', label: 'All Work Modes' },
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'onsite', label: 'Onsite' },
]

export const JOB_TYPE_OPTIONS = [
  { value: '', label: 'All Job Types' },
  { value: 'internship', label: 'Internship' },
  { value: 'full_time', label: 'Full-Time' },
  { value: 'part_time', label: 'Part-Time' },
  { value: 'contract', label: 'Contract' },
]

export const EXPERIENCE_LEVEL_OPTIONS = [
  { value: '', label: 'All Experience Levels' },
  { value: 'internship', label: 'Internship' },
  { value: 'entry', label: 'Entry / Fresher' },
  { value: 'mid', label: 'Mid-Level' },
  { value: 'senior', label: 'Senior' },
]

export const DISCOVERY_SOURCE_OPTIONS = [
  { value: '', label: 'All Sources' },
  { value: 'curated', label: 'Official Career Portals' },
  { value: 'remotive', label: 'Remotive Remote Feed' },
]

export function getStatusMeta(status) {
  return (
    APPLICATION_STATUS_LIST.find((s) => s.value === status) ||
    APPLICATION_STATUS_LIST[0]
  )
}

export function getPriorityMeta(priority) {
  return (
    APPLICATION_PRIORITY_LIST.find((p) => p.value === priority) ||
    APPLICATION_PRIORITY_LIST[1]
  )
}

export function isSafeHttpUrl(raw) {
  if (!raw || typeof raw !== 'string') return false
  const trimmed = raw.trim()
  if (!trimmed || /\s/.test(trimmed)) return false
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function formatShortDate(iso) {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ''
  return dt.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function toDateInputValue(iso) {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ''
  return dt.toISOString().slice(0, 10)
}

export function dateInputToIso(dateStr) {
  if (!dateStr || !String(dateStr).trim()) return null
  return `${String(dateStr).trim()}T12:00:00Z`
}

export function getDeadlineBadge(app) {
  if (!app?.deadline_at) return null
  if (app.is_overdue) {
    return {
      label: `Overdue (${formatShortDate(app.deadline_at)})`,
      classes:
        'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    }
  }
  const days = app.days_until_deadline
  if (days !== null && days !== undefined && days >= 0 && days <= 3) {
    const dayText = days === 0 ? 'Due Today' : `Due in ${days}d`
    return {
      label: `${dayText} (${formatShortDate(app.deadline_at)})`,
      classes:
        'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    }
  }
  return {
    label: `Deadline: ${formatShortDate(app.deadline_at)}`,
    classes:
      'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
  }
}

export function formatEventTitle(event) {
  if (!event) return 'Activity recorded'
  if (event.event_type === 'saved') return 'Saved job to tracker'
  if (event.event_type === 'created') return 'Application added to tracker'
  if (event.event_type === 'status_changed') {
    const fromLabel = getStatusMeta(event.from_status).label
    const toLabel = getStatusMeta(event.to_status).label
    return `Status changed: ${fromLabel} → ${toLabel}`
  }
  if (event.event_type === 'deadline_updated') return 'Deadline updated'
  if (event.event_type === 'follow_up_updated') return 'Follow-up date updated'
  if (event.event_type === 'note_updated') return 'Notes updated'
  return event.event_type
}
