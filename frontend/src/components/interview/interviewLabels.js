export const TURN_TYPE_META = {
  primary: {
    label: 'Primary Question',
    badgeClass:
      'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  },
  follow_up: {
    label: 'Follow-Up',
    badgeClass:
      'border-indigo-500/30 bg-[var(--accent-soft)] text-[var(--accent-text)]',
  },
  clarification: {
    label: 'Clarification',
    badgeClass:
      'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  example: {
    label: 'Example Request',
    badgeClass:
      'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  deeper_probe: {
    label: 'Deeper Probe',
    badgeClass:
      'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
}

const DIFFICULTY_LABELS = {
  Beginner: 'Easy',
  Intermediate: 'Medium',
  Advanced: 'Hard',
}

export function getTurnTypeMeta(turnType) {
  return TURN_TYPE_META[turnType] || TURN_TYPE_META.primary
}

export function formatDifficultyLabel(difficulty) {
  const friendly = DIFFICULTY_LABELS[difficulty]
  return friendly ? `${friendly} (${difficulty})` : difficulty || 'Medium'
}
