import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Briefcase,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  {
    id: 'resume',
    label: 'Resume Analysis',
    icon: FileText,
    to: '/resume-analysis',
  },
  { id: 'jobs', label: 'Job Matching', icon: Briefcase },
  { id: 'skills', label: 'Skill Gap Analysis', icon: Compass },
  { id: 'interview', label: 'Mock Interviews', icon: MessageSquare },
]

const MODULES = [
  {
    id: 'resume',
    title: 'Resume Analysis',
    badge: 'Available Now',
    active: true,
    to: '/resume-analysis',
    cta: 'Open Resume Analyzer',
    description:
      'Upload your PDF or DOCX resume to receive an overall score, section breakdown, strengths, weaknesses, and AI improvement tips.',
    icon: FileText,
  },
  {
    id: 'jobs',
    title: 'Job Matching',
    badge: 'Planned for Phase 4',
    active: false,
    description:
      'Compare your profile against target tech roles and view compatibility percentages based on your skills.',
    icon: Briefcase,
  },
  {
    id: 'skills',
    title: 'Skill Gap Analysis',
    badge: 'Planned for Phase 4',
    active: false,
    description:
      'Identify missing technical competencies for your desired role with structured learning steps.',
    icon: Compass,
  },
  {
    id: 'interview',
    title: 'Mock Interviews',
    badge: 'Planned for Phase 5',
    active: false,
    description:
      'Practice interactive technical and HR interview questions tailored to your target role and resume.',
    icon: MessageSquare,
  },
]

export function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [activeNav, setActiveNav] = useState('overview')

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const formattedJoinDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Just now'

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-semibold tracking-tight text-white">
                CareerPilot AI
              </span>
              <p className="text-xs text-slate-400">Personal Career Workspace</p>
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

        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-6 pb-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeNav === item.id
            if (item.to) {
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-indigo-300 transition hover:bg-indigo-600/20 hover:text-white"
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              )
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <section className="mb-8 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-900/50 p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Authenticated Session
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Welcome, {user?.full_name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Your CareerPilot AI workspace is ready. Start by uploading your
                resume in the AI Resume Analysis module, or preview upcoming
                career tools below.
              </p>
              <div className="mt-5">
                <Link
                  to="/resume-analysis"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
                >
                  <FileText className="h-4 w-4" />
                  <span>Analyze Resume</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-xs text-slate-400">
              <p>
                Signed in as{' '}
                <span className="font-medium text-slate-200">{user?.email}</span>
              </p>
              <p className="mt-1">Member since {formattedJoinDate}</p>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Career Preparation Modules
            </h2>
            {activeNav !== 'overview' && (
              <button
                type="button"
                onClick={() => setActiveNav('overview')}
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Show all modules
              </button>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {MODULES.filter(
              (mod) => activeNav === 'overview' || mod.id === activeNav
            ).map((mod) => {
              const Icon = mod.icon
              return (
                <div
                  key={mod.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/15 text-indigo-400">
                          <Icon className="h-5 w-5" />
                        </div>
                        <h3 className="text-lg font-semibold text-white">
                          {mod.title}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          mod.active
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {mod.badge}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-400">
                      {mod.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-slate-800/80 pt-4">
                    {mod.active ? (
                      <Link
                        to={mod.to}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-400 transition hover:text-indigo-300"
                      >
                        <span>{mod.cta}</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        Module placeholder — implementation starts in later phases
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
