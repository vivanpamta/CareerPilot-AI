import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  Briefcase,
  Compass,
  FileText,
  LayoutGrid,
  ListTodo,
  Map,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { AppHeader } from '../components/AppHeader'
import { useAuth } from '../context/useAuth'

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
    badge: 'Available Now',
    active: true,
    to: '/job-matching',
    cta: 'Open Job Matcher',
    description:
      'Compare your analyzed resume against any job description with a transparent weighted rubric and skill match breakdown.',
    icon: Briefcase,
  },
  {
    id: 'skills',
    title: 'Skill Gap Analysis',
    badge: 'Available Now',
    active: true,
    to: '/skill-gap',
    cta: 'Open Skill Gap Analyzer',
    description:
      'Evaluate your resume against predefined or custom career roles to identify missing skills, priorities, and project ideas.',
    icon: Compass,
  },
  {
    id: 'roadmap',
    title: 'Learning Roadmap',
    badge: 'Available Now',
    active: true,
    to: '/learning-roadmap',
    cta: 'Open Learning Roadmap',
    description:
      'Generate a 5-stage personalized study plan from your skill gaps and track completed items across sessions.',
    icon: Map,
  },
  {
    id: 'interview',
    title: 'Mock Interviews',
    badge: 'Available Now',
    active: true,
    to: '/mock-interviews',
    cta: 'Start Mock Interview',
    secondaryTo: '/mock-interviews?tab=history',
    secondaryCta: 'History & Reports',
    description:
      'Practice interactive technical, HR, and mixed interviews tailored to your role and resume with rubric-based feedback.',
    icon: MessageSquare,
  },
]

export function Dashboard() {
  const { user } = useAuth()

  const formattedJoinDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Just now'

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="Personal Career Workspace" />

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
                Your CareerPilot AI workspace is ready. Analyze your resume,
                check job compatibility, identify skill gaps, and follow your
                personalized learning roadmap.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to="/resume-analysis"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
                >
                  <FileText className="h-4 w-4" />
                  <span>Analyze Resume</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/job-matching"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
                >
                  <Briefcase className="h-4 w-4" />
                  <span>Match a Job</span>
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

        <section className="mb-8 rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/40 via-slate-900 to-slate-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                Central Intelligence Hub
              </span>
              <h2 className="mt-2.5 text-xl font-bold text-white">
                AI Career Assistant &amp; Readiness Hub
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-300">
                View your Career Readiness Score, chat with your personalized AI
                Career Assistant, explore role recommendations, and track your
                action plan.
              </p>
            </div>

            <Link
              to="/career-assistant"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              <LayoutGrid className="h-4 w-4" />
              <span>Open Career Overview</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                to: '/career-assistant',
                label: 'Career Overview',
                desc: 'Readiness score & profile completeness',
                icon: LayoutGrid,
              },
              {
                to: '/career-assistant/chat',
                label: 'AI Career Chat',
                desc: 'Ask contextual placement questions',
                icon: Bot,
              },
              {
                to: '/career-assistant/recommendations',
                label: 'Recommendations',
                desc: 'Evidence-based career role matches',
                icon: Compass,
              },
              {
                to: '/career-assistant/action-plan',
                label: 'Action Plan',
                desc: 'Prioritized steps & progress tracking',
                icon: ListTodo,
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 transition hover:border-indigo-500/50 hover:bg-slate-900"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-indigo-400" />
                    <span className="text-sm font-semibold text-white">
                      {item.label}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">{item.desc}</p>
                </Link>
              )
            })}
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Career Preparation Modules
          </h2>

          <div className="grid gap-5 md:grid-cols-2">
            {MODULES.map((mod) => {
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

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                    {mod.active ? (
                      <>
                        <Link
                          to={mod.to}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-400 transition hover:text-indigo-300"
                        >
                          <span>{mod.cta}</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        {mod.secondaryTo && (
                          <Link
                            to={mod.secondaryTo}
                            className="text-xs font-medium text-slate-400 transition hover:text-slate-200"
                          >
                            {mod.secondaryCta}
                          </Link>
                        )}
                      </>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        Module placeholder — implementation starts in Phase 5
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
