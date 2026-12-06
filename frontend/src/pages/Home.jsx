import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  FileText,
  LogIn,
  Map,
  MessageSquare,
  RefreshCw,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react'
import { checkBackendHealth } from '../api/client'
import { ThemeToggle } from '../components/ThemeToggle'
import { useAuth } from '../context/useAuth'

const PLATFORM_MODULES = [
  {
    title: 'AI Resume Analysis',
    description:
      'Upload PDF or DOCX resumes for structured section scoring, skill extraction, and targeted improvements.',
    icon: FileText,
  },
  {
    title: 'Smart Job Matching',
    description:
      'Benchmark your resume against real job descriptions with transparent weighted rubric scoring.',
    icon: Briefcase,
  },
  {
    title: 'Skill Gap & Roadmaps',
    description:
      'Identify missing competencies for target roles and follow a trackable 5-stage learning plan.',
    icon: Compass,
  },
  {
    title: 'AI Mock Interviews',
    description:
      'Practice interactive technical, HR, and mixed interviews with per-answer evaluations and final reports.',
    icon: MessageSquare,
  },
  {
    title: 'Learning Path Tracker',
    description:
      'Complete practical exercises and portfolio project milestones step-by-step across sessions.',
    icon: Map,
  },
  {
    title: 'AI Career Assistant',
    description:
      'Get career readiness scoring, contextual AI chat guidance, role recommendations, and action plans.',
    icon: Bot,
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
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header
        style={{ backgroundColor: 'var(--header-bg)' }}
        className="sticky top-0 z-30 border-b border-[var(--border-subtle)] backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg">
                CareerPilot AI
              </span>
              <p className="text-[11px] text-[var(--text-muted)]">
                Career Guidance &amp; Placement Platform
              </p>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 sm:gap-3">
            <ThemeToggle variant="segmented" />

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="cp-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm"
              >
                <span>Dashboard ({user?.full_name?.split(' ')[0]})</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="cp-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Log In</span>
                </Link>
                <Link
                  to="/register"
                  className="cp-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Get Started</span>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="cp-card mb-10 overflow-hidden p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)]">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Career &amp; Placement Suite
            </span>
          </div>

          <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[2.6rem] lg:leading-[1.15]">
            Navigate Your Placement Journey with Structured AI Intelligence
          </h1>
          <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            Analyze your resume, evaluate compatibility against real job
            descriptions, close skill gaps with curated learning roadmaps, and
            practice realistic mock interviews in one unified workspace.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="cp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
              >
                <span>Open Career Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="cp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="cp-btn-secondary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                >
                  <span>Sign In</span>
                </Link>
              </>
            )}
          </div>

          <div className="cp-card-subtle mt-8 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Activity className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Backend Service Health
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Live connectivity check against FastAPI{' '}
                    <code className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px]">
                      /health
                    </code>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleTestConnection}
                disabled={status === 'checking'}
                className="cp-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${
                    status === 'checking' ? 'animate-spin' : ''
                  }`}
                />
                <span>Test Connection</span>
              </button>
            </div>

            <div className="mt-4 border-t border-[var(--border-subtle)] pt-4 text-sm">
              {status === 'checking' && (
                <p className="text-[var(--text-muted)]">
                  Connecting to FastAPI backend...
                </p>
              )}

              {status === 'connected' && healthData && (
                <div className="flex flex-wrap items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span className="font-semibold">Connected:</span>
                  <span className="text-[var(--text-secondary)]">
                    Service <strong>{healthData.service}</strong> | Status:{' '}
                    <strong>{healthData.status}</strong> | Database:{' '}
                    <strong>{healthData.database}</strong>
                  </span>
                </div>
              )}

              {status === 'error' && (
                <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                  <XCircle className="h-5 w-5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                Platform Capabilities
              </p>
              <h2 className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                Everything Needed for Placement Readiness
              </h2>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PLATFORM_MODULES.map((mod) => {
              const Icon = mod.icon
              return (
                <div key={mod.title} className="cp-card p-5 transition hover:border-indigo-500/40">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-[var(--text-primary)]">
                      {mod.title}
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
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
