import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Briefcase,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Map,
  MessageSquare,
  Sparkles,
  User as UserIcon,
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

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight text-white">
              CareerPilot AI
            </span>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-sm sm:flex">
            <UserIcon className="h-4 w-4 text-indigo-400" />
            <span className="font-medium text-slate-200">
              {user?.full_name}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-6 pb-3">
        {NAV_LINKS.map((item) => {
          const Icon = item.icon
          const isActive =
            location.pathname === item.to ||
            (item.to === '/mock-interviews' &&
              location.pathname.startsWith('/mock-interviews')) ||
            (item.to === '/career-assistant' &&
              location.pathname.startsWith('/career-assistant'))
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isActive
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
    </header>
  )
}
