import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Bot,
  Briefcase,
  ClipboardList,
  Compass,
  FileText,
  LayoutDashboard,
  LayoutGrid,
  ListTodo,
  LogOut,
  Map,
  MessageSquare,
  Search,
  Sparkles,
  Target,
  X,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { AppHeader } from './AppHeader'
import { ThemeToggle } from './ThemeToggle'

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, exact: true },
    ],
  },
  {
    label: 'Career Tools',
    items: [
      { to: '/resume-analysis', label: 'Resume Analysis', icon: FileText },
      {
        to: '/jobs/discover',
        label: 'Job Discovery',
        icon: Search,
        matchPrefix: '/jobs/discover',
      },
      { to: '/job-matching', label: 'Job Matching', icon: Briefcase },
      {
        to: '/applications',
        label: 'Application Tracker',
        icon: ClipboardList,
        matchPrefix: '/applications',
      },
      { to: '/skill-gap', label: 'Skill Gap Analysis', icon: Compass },
      { to: '/learning-roadmap', label: 'Learning Roadmap', icon: Map },
      {
        to: '/mock-interviews',
        label: 'Mock Interviews',
        icon: MessageSquare,
        matchPrefix: '/mock-interviews',
      },
    ],
  },
  {
    label: 'AI Career Assistant',
    items: [
      {
        to: '/career-assistant',
        label: 'Career Overview',
        icon: LayoutGrid,
        exact: true,
      },
      { to: '/career-assistant/chat', label: 'AI Career Chat', icon: Bot },
      {
        to: '/career-assistant/recommendations',
        label: 'Recommendations',
        icon: Target,
      },
      {
        to: '/career-assistant/action-plan',
        label: 'Action Plan',
        icon: ListTodo,
      },
    ],
  },
]

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'CP'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const isItemActive = (item) => {
    if (item.exact) {
      return location.pathname === item.to
    }
    if (item.matchPrefix) {
      return location.pathname.startsWith(item.matchPrefix)
    }
    return location.pathname === item.to
  }

  const handleLogout = () => {
    onNavigate?.()
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--sidebar-bg)',
        borderColor: 'var(--sidebar-border)',
        color: 'var(--sidebar-text)',
      }}
      className="flex h-full flex-col border-r"
    >
      <div
        style={{ borderColor: 'var(--sidebar-border)' }}
        className="flex h-16 shrink-0 items-center justify-between border-b px-5"
      >
        <Link
          to="/dashboard"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2.5"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-950/50">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-white">
              CareerPilot AI
            </span>
            <span className="block truncate text-[10px] font-medium uppercase tracking-wider text-indigo-300/80">
              Placement Suite
            </span>
          </div>
        </Link>
      </div>

      <nav
        aria-label="Primary sidebar navigation"
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = isItemActive(item)
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                        active
                          ? 'bg-gradient-to-r from-indigo-600 to-indigo-500/90 text-white shadow-sm shadow-indigo-950/40'
                          : 'text-slate-300 hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 transition ${
                          active
                            ? 'text-white'
                            : 'text-slate-400 group-hover:text-indigo-300'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div
        style={{ borderColor: 'var(--sidebar-border)' }}
        className="shrink-0 border-t p-3.5"
      >
        <div
          style={{
            backgroundColor: 'var(--sidebar-surface)',
            borderColor: 'var(--sidebar-border)',
          }}
          className="rounded-xl border p-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500/30 to-violet-500/30 text-xs font-bold text-indigo-200 ring-1 ring-indigo-400/30">
              {getInitials(user?.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {user?.full_name || 'Student'}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {user?.email || ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export function WorkspaceShell({ subtitle, children, maxWidthClass = 'max-w-6xl' }) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  useEffect(() => {
    if (!mobileDrawerOpen) return
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [mobileDrawerOpen])

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop persistent dark navy sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:w-64">
        <SidebarContent />
      </aside>

      {/* Mobile / tablet slide-over sidebar */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative flex h-full w-72 max-w-[85vw] flex-col shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3.5 right-3 z-10 rounded-lg border border-slate-700 bg-slate-900/90 p-1.5 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent onNavigate={() => setMobileDrawerOpen(false)} />
            <div
              style={{
                backgroundColor: 'var(--sidebar-bg)',
                borderColor: 'var(--sidebar-border)',
              }}
              className="flex items-center justify-between border-t px-4 py-3"
            >
              <span className="text-xs font-medium text-slate-300">Theme</span>
              <ThemeToggle variant="segmented" />
            </div>
          </div>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <AppHeader
          subtitle={subtitle}
          showMobileNavButton
          onOpenMobileNav={() => setMobileDrawerOpen(true)}
        />

        <main className={`mx-auto w-full flex-1 ${maxWidthClass} px-4 py-6 sm:px-6 sm:py-8`}>
          {children}
        </main>
      </div>
    </div>
  )
}
