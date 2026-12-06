import { Link, useLocation } from 'react-router-dom'
import { Bot, Compass, LayoutGrid, ListTodo } from 'lucide-react'

const CAREER_TABS = [
  { to: '/career-assistant', label: 'Career Overview', icon: LayoutGrid },
  { to: '/career-assistant/chat', label: 'AI Career Chat', icon: Bot },
  {
    to: '/career-assistant/recommendations',
    label: 'Recommendations',
    icon: Compass,
  },
  {
    to: '/career-assistant/action-plan',
    label: 'Action Plan',
    icon: ListTodo,
  },
]

export function CareerSubNav() {
  const location = useLocation()

  return (
    <div className="mb-6 flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-4">
      {CAREER_TABS.map((tab) => {
        const Icon = tab.icon
        const isActive = location.pathname === tab.to
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              isActive
                ? 'border-indigo-500 bg-indigo-600 text-white shadow-xs'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </Link>
        )
      })}
    </div>
  )
}
