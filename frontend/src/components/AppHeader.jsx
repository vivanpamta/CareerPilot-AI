import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Briefcase,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'

const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/career-assistant', label: 'Career Assistant', icon: Sparkles },
  { to: '/resume-analysis', label: 'Resume Analysis', icon: FileText },
  { to: '/job-matching', label: 'Job Matching', icon: Briefcase },
  { to: '/skill-gap', label: 'Skill Gap', icon: Compass },
  { to: '/learning-roadmap', label: 'Learning Roadmap', icon: Map },
  { to: '/mock-interviews', label: 'Mock Interviews', icon: MessageSquare },
]

export function AppHeader({ subtitle = 'Personal Career Workspace' }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleLogout = () => {
    setMobileMenuOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  const isRouteActive = (to) =>
    location.pathname === to ||
    (to === '/mock-interviews' &&
      location.pathname.startsWith('/mock-interviews')) ||
    (to === '/career-assistant' &&
      location.pathname.startsWith('/career-assistant'))

  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4">
        <Link to="/dashboard" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-base font-semibold tracking-tight text-white sm:text-lg">
              CareerPilot AI
            </span>
            <p className="truncate text-[11px] text-slate-400 sm:text-xs">
              {subtitle}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-sm md:flex">
            <UserIcon className="h-4 w-4 text-indigo-400" />
            <span className="max-w-[160px] truncate font-medium text-slate-200">
              {user?.full_name}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="hidden items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 md:inline-flex"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200 transition hover:bg-slate-800 md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Desktop navigation */}
      <nav
        aria-label="Primary navigation"
        className="mx-auto hidden max-w-6xl flex-wrap gap-1.5 px-6 pb-3 md:flex"
      >
        {NAV_LINKS.map((item) => {
          const Icon = item.icon
          const active = isRouteActive(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-800 bg-slate-950/95 px-4 py-3 md:hidden"
        >
          <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs">
            <span className="flex items-center gap-2 font-medium text-slate-200">
              <UserIcon className="h-4 w-4 text-indigo-400" />
              <span className="truncate">{user?.full_name}</span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon
              const active = isRouteActive(item.to)
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </div>
        </nav>
      )}
    </header>
  )
}
