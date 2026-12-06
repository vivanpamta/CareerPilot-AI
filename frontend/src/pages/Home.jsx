import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Compass,
  FileText,
  LogIn,
  MessageSquare,
  RefreshCw,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react'
import { checkBackendHealth } from '../api/client'
import { useAuth } from '../context/useAuth'

const PLANNED_MODULES = [
  {
    title: 'Resume Analysis',
    description: 'AI-powered resume feedback, ATS scoring, and skill extraction.',
    icon: FileText,
  },
  {
    title: 'Smart Job Matching',
    description: 'Role matching based on your skills, projects, and preferences.',
    icon: Briefcase,
  },
  {
    title: 'Skill Gap Analysis',
    description: 'Clear breakdown of missing skills and learning recommendations.',
    icon: Compass,
  },
  {
    title: 'AI Mock Interviews',
    description: 'Role-specific practice questions with structured feedback.',
    icon: MessageSquare,
  },
]

export function Home() {
  const { isAuthenticated, user } = useAuth()
  const [status, setStatus] = useState('checking')
  const [healthData, setHealthData] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  const fetchHealth = useCallback(async () => {
    try {
      const data = await checkBackendHealth()
      return { ok: true, data }
    } catch (error) {
      return {
        ok: false,
        message:
          error?.message || 'Unable to reach the FastAPI backend server.',
      }
    }
  }, [])

  const handleTestConnection = async () => {
    setStatus('checking')
    setErrorMessage('')
    const result = await fetchHealth()
    if (result.ok) {
      setHealthData(result.data)
      setStatus('connected')
    } else {
      setHealthData(null)
      setStatus('error')
      setErrorMessage(result.message)
    }
  }

  useEffect(() => {
    let active = true
    fetchHealth().then((result) => {
      if (!active) return
      if (result.ok) {
        setHealthData(result.data)
        setStatus('connected')
      } else {
        setHealthData(null)
        setStatus('error')
        setErrorMessage(result.message)
      }
    })
    return () => {
      active = false
    }
  }, [fetchHealth])

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-semibold tracking-tight text-white">
                CareerPilot AI
              </span>
              <p className="text-xs text-slate-400">
                Career Guidance & Placement Prep
              </p>
            </div>
          </Link>

          <nav className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
              >
                <span>Dashboard ({user?.full_name?.split(' ')[0]})</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Log In</span>
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Get Started</span>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <section className="mb-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              Phase 2: Authentication & Database Ready
            </span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Navigate Your Placement Journey with CareerPilot AI
          </h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Create your student account to access your personalized career
            dashboard. Built with React, FastAPI, SQLite, and JWT
            authentication.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500"
              >
                <span>Open Career Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500"
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
                >
                  <span>Sign In</span>
                </Link>
              </>
            )}
          </div>

          <div className="mt-8 rounded-xl border border-slate-800 bg-slate-950/80 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Activity className="h-5 w-5 text-indigo-400" />
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Backend Connection Check
                  </h2>
                  <p className="text-xs text-slate-400">
                    Tests Axios communication with FastAPI <code>/health</code>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleTestConnection}
                disabled={status === 'checking'}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-slate-700 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${
                    status === 'checking' ? 'animate-spin' : ''
                  }`}
                />
                Test Connection
              </button>
            </div>

            <div className="mt-4 border-t border-slate-800 pt-4 text-sm">
              {status === 'checking' && (
                <p className="text-slate-400">Connecting to FastAPI backend...</p>
              )}

              {status === 'connected' && healthData && (
                <div className="flex flex-wrap items-center gap-3 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span className="font-medium">Connected:</span>
                  <span className="text-slate-300">
                    Service <strong>{healthData.service}</strong> | Status:{' '}
                    <strong>{healthData.status}</strong> | Database:{' '}
                    <strong>{healthData.database}</strong>
                  </span>
                </div>
              )}

              {status === 'error' && (
                <div className="flex items-center gap-2.5 text-rose-400">
                  <XCircle className="h-5 w-5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Upcoming Platform Modules
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {PLANNED_MODULES.map((mod) => {
              const Icon = mod.icon
              return (
                <div
                  key={mod.title}
                  className="rounded-xl border border-slate-800 bg-slate-900/50 p-5"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-indigo-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-white">{mod.title}</h3>
                  </div>
                  <p className="mt-2.5 text-sm text-slate-400">
                    {mod.description}
                  </p>
                </div>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
