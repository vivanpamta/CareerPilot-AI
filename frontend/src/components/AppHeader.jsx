import { LogOut, Menu, Sparkles, User as UserIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { ThemeToggle } from './ThemeToggle'

export function AppHeader({
  subtitle = 'Personal Career Workspace',
  onOpenMobileNav,
  showMobileNavButton = false,
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header
      style={{ backgroundColor: 'var(--header-bg)' }}
      className="sticky top-0 z-30 border-b border-[var(--border-subtle)] backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {showMobileNavButton && (
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label="Open navigation menu"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <Link
            to="/dashboard"
            className="flex min-w-0 items-center gap-2.5 lg:hidden"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="truncate text-sm font-bold tracking-tight text-[var(--text-primary)]">
              CareerPilot AI
            </span>
          </Link>

          <div className="hidden min-w-0 lg:block">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-faint)]">
              Workspace
            </p>
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <ThemeToggle variant="segmented" />

          <div className="hidden items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs md:flex">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <UserIcon className="h-3.5 w-3.5" />
            </span>
            <span className="max-w-[150px] truncate font-semibold text-[var(--text-primary)]">
              {user?.full_name}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  )
}
