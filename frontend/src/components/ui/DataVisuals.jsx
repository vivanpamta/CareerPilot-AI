import { useState } from 'react'
import { getScoreTone } from './themeTones'

export function ScoreRing({
  score,
  size = 112,
  strokeWidth = 9,
  label = 'Score',
  isAvailable = true,
  toneLabels,
}) {
  const safeScore =
    isAvailable && typeof score === 'number'
      ? Math.max(0, Math.min(100, score))
      : 0
  const tone = getScoreTone(isAvailable ? safeScore : null, toneLabels)

  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (safeScore / 100) * circumference

  return (
    <div className="inline-flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`${label}: ${isAvailable ? `${safeScore} out of 100` : 'Pending'}`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--ring-track)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={`text-2xl font-bold leading-none ${tone.text}`}>
            {isAvailable ? safeScore : '—'}
          </span>
          <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {isAvailable ? '/ 100' : 'Pending'}
          </span>
        </div>
      </div>

      {label && (
        <span
          className={`mt-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tone.badge}`}
        >
          {isAvailable ? tone.label : label}
        </span>
      )}
    </div>
  )
}

export function ScoreBarChart({ items = [], emptyMessage = 'No scores yet.' }) {
  const [hoveredKey, setHoveredKey] = useState(null)

  if (!items || items.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-[var(--text-muted)]">
        {emptyMessage}
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const available = item.score !== null && item.score !== undefined
        const numeric = available ? Math.max(0, Math.min(100, item.score)) : 0
        const tone = getScoreTone(available ? numeric : null)
        const isHovered = hoveredKey === item.key

        return (
          <div
            key={item.key}
            onMouseEnter={() => setHoveredKey(item.key)}
            onMouseLeave={() => setHoveredKey(null)}
            className="relative rounded-xl border border-transparent px-2.5 py-2 transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-[var(--text-secondary)]">
                {item.label}
              </span>
              <span className={`shrink-0 font-bold ${tone.text}`}>
                {available ? `${numeric}%` : 'Not started'}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
                style={{ width: `${numeric}%` }}
              />
            </div>

            {isHovered && item.tooltip && (
              <div className="mt-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] shadow-sm">
                {item.tooltip}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
