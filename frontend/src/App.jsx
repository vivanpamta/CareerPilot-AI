import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import {
  Activity,
  Briefcase,
  CheckCircle2,
  Compass,
  FileText,
  MessageSquare,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { checkBackendHealth } from './api/client'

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

function HomePage() {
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
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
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
          </div>

          <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            Phase 1 Foundation
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <section className="mb-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Welcome to CareerPilot AI
          </h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Your AI-powered placement preparation workspace. The React frontend
            and FastAPI backend foundation are wired together and ready for
            upcoming feature phases.
          </p>

          <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/80 p-5">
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
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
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

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
