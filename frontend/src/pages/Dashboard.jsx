import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Bot,
  Briefcase,
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock,
  Compass,
  FileText,
  LayoutGrid,
  ListTodo,
  Loader2,
  Map as MapIcon,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react'
import {
  fetchApplicationAnalytics,
  fetchApplications,
  fetchCareerActionPlans,
  fetchCareerProfile,
  fetchCareerReadiness,
  fetchCareerRecommendations,
  fetchInterviewHistory,
  fetchJobMatchHistory,
  fetchResumeHistory,
  fetchRoadmaps,
  fetchSkillGapHistory,
} from '../api/client'
import { WorkspaceShell } from '../components/WorkspaceShell'
import {
  APPLICATION_STATUS_LIST,
  formatShortDate,
  getDeadlineBadge,
} from '../components/jobs/applicationConstants'
import { ScoreBarChart, ScoreRing } from '../components/ui/DataVisuals'
import { Card } from '../components/ui/PagePrimitives'
import { getScoreTone } from '../components/ui/themeTones'
import { useAuth } from '../context/useAuth'

const COMPLETENESS_LINKS = [
  { key: 'resume', label: 'Resume Analysis', to: '/resume-analysis' },
  { key: 'job_matching', label: 'Job Matching', to: '/job-matching' },
  { key: 'skill_gap', label: 'Skill Gap Analysis', to: '/skill-gap' },
  { key: 'learning_roadmap', label: 'Learning Roadmap', to: '/learning-roadmap' },
  { key: 'mock_interview', label: 'Mock Interviews', to: '/mock-interviews' },
]

const QUICK_MODULES = [
  {
    id: 'resume',
    title: 'Resume Analyzer',
    to: '/resume-analysis',
    cta: 'Open Analyzer',
    description:
      'Upload PDF or DOCX resumes for scoring, section breakdown, and actionable recommendations.',
    icon: FileText,
  },
  {
    id: 'jobs',
    title: 'Job Matcher',
    to: '/job-matching',
    cta: 'Match a Job',
    description:
      'Compare your resume against target job descriptions with weighted rubric alignment.',
    icon: Briefcase,
  },
  {
    id: 'skills',
    title: 'Skill Gap Analyzer',
    to: '/skill-gap',
    cta: 'Analyze Gaps',
    description:
      'Benchmark against industry roles to surface missing skills and capstone ideas.',
    icon: Compass,
  },
  {
    id: 'roadmap',
    title: 'Learning Roadmap',
    to: '/learning-roadmap',
    cta: 'Track Roadmap',
    description:
      'Follow a 5-stage study plan generated from your skill gaps with persistent tracking.',
    icon: MapIcon,
  },
  {
    id: 'interview',
    title: 'Mock Interviews',
    to: '/mock-interviews',
    cta: 'Start Practice',
    description:
      'Run AI-evaluated technical, HR, or mixed interviews with detailed final reports.',
    icon: MessageSquare,
  },
  {
    id: 'chat',
    title: 'AI Career Chat',
    to: '/career-assistant/chat',
    cta: 'Ask Assistant',
    description:
      'Chat with an AI career advisor grounded in your actual CareerPilot profile data.',
    icon: Bot,
  },
]

export function Dashboard() {
  const { user } = useAuth()

  const [isLoading, setIsLoading] = useState(true)
  const [profile, setProfile] = useState(null)
  const [readiness, setReadiness] = useState(null)
  const [resumes, setResumes] = useState([])
  const [jobMatches, setJobMatches] = useState([])
  const [skillGaps, setSkillGaps] = useState([])
  const [roadmaps, setRoadmaps] = useState([])
  const [interviews, setInterviews] = useState([])
  const [recommendations, setRecommendations] = useState([])
  const [actionPlans, setActionPlans] = useState([])
  const [appAnalytics, setAppAnalytics] = useState(null)
  const [trackedApps, setTrackedApps] = useState([])

  useEffect(() => {
    let active = true
    Promise.allSettled([
      fetchCareerProfile(),
      fetchCareerReadiness(),
      fetchResumeHistory(),
      fetchJobMatchHistory(),
      fetchSkillGapHistory(),
      fetchRoadmaps(),
      fetchInterviewHistory(),
      fetchCareerRecommendations(),
      fetchCareerActionPlans(),
      fetchApplicationAnalytics(),
      fetchApplications({ sortBy: 'deadline_at', sortOrder: 'asc' }),
    ])
      .then((results) => {
        if (!active) return
        const val = (idx, fallback) =>
          results[idx]?.status === 'fulfilled' ? results[idx].value : fallback

        setProfile(val(0, null))
        setReadiness(val(1, null))
        setResumes(val(2, []))
        setJobMatches(val(3, []))
        setSkillGaps(val(4, []))
        setRoadmaps(val(5, []))
        setInterviews(val(6, []))
        setRecommendations(val(7, []))
        setActionPlans(val(8, []))
        setAppAnalytics(val(9, null))
        setTrackedApps(val(10, []))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const formattedJoinDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Recently'

  const recentActivity = useMemo(() => {
    const events = []

    for (const r of resumes) {
      events.push({
        id: `resume-${r.id}`,
        title: `Analyzed resume "${r.original_filename}"`,
        meta: `Score: ${r.overall_score}/100`,
        createdAt: r.created_at,
        to: '/resume-analysis',
        icon: FileText,
        badgeTone: getScoreTone(r.overall_score).badge,
      })
    }

    for (const m of jobMatches) {
      events.push({
        id: `job-${m.id}`,
        title: `Matched "${m.job_title}"${m.company_name ? ` at ${m.company_name}` : ''}`,
        meta: `Match: ${m.overall_score}/100`,
        createdAt: m.created_at,
        to: '/job-matching',
        icon: Briefcase,
        badgeTone: getScoreTone(m.overall_score).badge,
      })
    }

    for (const g of skillGaps) {
      events.push({
        id: `gap-${g.id}`,
        title: `Skill gap analysis for "${g.target_role}"`,
        meta: g.is_custom_role ? 'Custom Role' : 'Target Role',
        createdAt: g.created_at,
        to: '/skill-gap',
        icon: Compass,
        badgeTone:
          'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
      })
    }

    for (const rm of roadmaps) {
      events.push({
        id: `rm-${rm.id}`,
        title: `Learning roadmap: "${rm.target_role}"`,
        meta: `${rm.completion_percentage}% (${rm.completed_items}/${rm.total_items})`,
        createdAt: rm.created_at,
        to: '/learning-roadmap',
        icon: MapIcon,
        badgeTone:
          'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
      })
    }

    for (const iv of interviews) {
      events.push({
        id: `iv-${iv.id}`,
        title: `Mock interview: "${iv.role}"`,
        meta:
          iv.overall_score !== null
            ? `${iv.overall_score}/100`
            : iv.status === 'in_progress'
              ? 'In Progress'
              : 'Completed',
        createdAt: iv.created_at,
        to:
          iv.status === 'in_progress'
            ? `/mock-interviews/${iv.id}/live`
            : `/mock-interviews/${iv.id}/report`,
        icon: MessageSquare,
        badgeTone:
          iv.overall_score !== null
            ? getScoreTone(iv.overall_score).badge
            : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
      })
    }

    return events
      .filter((e) => e.createdAt)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 6)
  }, [resumes, jobMatches, skillGaps, roadmaps, interviews])

  const readinessChartItems = useMemo(() => {
    if (!readiness?.components) return []
    return readiness.components.map((comp) => ({
      key: comp.key,
      label: `${comp.label} (${comp.effective_weight}%)`,
      score: comp.available ? comp.score : null,
      tooltip: comp.details,
    }))
  }, [readiness])

  const latestResume = resumes[0] || null
  const latestJob = jobMatches[0] || null
  const latestRoadmap = roadmaps[0] || null
  const completedInterviews = interviews.filter((i) => i.overall_score !== null)
  const latestRec = recommendations[0] || null
  const latestPlan = actionPlans[0] || null

  const avgInterviewScore = profile?.mock_interviews?.average_interview_score
  const roadmapProgressPct = profile?.learning_roadmaps?.has_roadmaps
    ? profile.learning_roadmaps.overall_progress_percentage
    : null

  return (
    <WorkspaceShell subtitle="Dashboard Overview">
      {/* Welcome Banner */}
      <section className="cp-card mb-6 overflow-hidden p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Active Workspace
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                Member since {formattedJoinDate}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Welcome back, {user?.full_name}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              Track your real placement readiness across resume quality, role
              matching, skill roadmaps, and mock interviews.
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                to="/resume-analysis"
                className="cp-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm"
              >
                <FileText className="h-4 w-4" />
                <span>Analyze Resume</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/job-matching"
                className="cp-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm"
              >
                <Briefcase className="h-4 w-4" />
                <span>Match a Job</span>
              </Link>
              <Link
                to="/mock-interviews"
                className="cp-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Practice Interview</span>
              </Link>
              <Link
                to="/career-assistant/chat"
                className="cp-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm"
              >
                <Bot className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                <span>Ask Career AI</span>
              </Link>
            </div>
          </div>

          <div className="cp-card-subtle shrink-0 px-4 py-3 text-xs">
            <p className="font-medium text-[var(--text-muted)]">Signed in account</p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">
              {user?.email}
            </p>
            {profile?.completeness && (
              <p className="mt-1.5 text-[11px] font-medium text-[var(--accent-text)]">
                {profile.completeness.completed_modules} of{' '}
                {profile.completeness.total_modules} core modules completed
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Real KPI Metrics Strip */}
      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          to="/resume-analysis"
          className="cp-card group p-5 transition hover:border-indigo-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Latest Resume
            </span>
            <FileText className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
          </div>
          {isLoading ? (
            <Loader2 className="mt-3 h-5 w-5 animate-spin text-indigo-500" />
          ) : latestResume ? (
            <>
              <p
                className={`mt-2 text-2xl font-bold ${
                  getScoreTone(latestResume.overall_score).text
                }`}
              >
                {latestResume.overall_score}
                <span className="text-sm font-normal text-[var(--text-muted)]">
                  /100
                </span>
              </p>
              <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                {latestResume.original_filename} ({resumes.length} total)
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-xl font-bold text-[var(--text-primary)]">
                Not Analyzed
              </p>
              <p className="mt-1 text-xs font-medium text-[var(--accent-text)]">
                Upload resume →
              </p>
            </>
          )}
        </Link>

        <Link
          to="/job-matching"
          className="cp-card group p-5 transition hover:border-indigo-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Latest Job Match
            </span>
            <Briefcase className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
          </div>
          {isLoading ? (
            <Loader2 className="mt-3 h-5 w-5 animate-spin text-indigo-500" />
          ) : latestJob ? (
            <>
              <p
                className={`mt-2 text-2xl font-bold ${
                  getScoreTone(latestJob.overall_score).text
                }`}
              >
                {latestJob.overall_score}
                <span className="text-sm font-normal text-[var(--text-muted)]">
                  /100
                </span>
              </p>
              <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                {latestJob.job_title} ({jobMatches.length} saved)
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-xl font-bold text-[var(--text-primary)]">
                No Matches
              </p>
              <p className="mt-1 text-xs font-medium text-[var(--accent-text)]">
                Run job match →
              </p>
            </>
          )}
        </Link>

        <Link
          to="/learning-roadmap"
          className="cp-card group p-5 transition hover:border-indigo-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Roadmap Progress
            </span>
            <MapIcon className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
          </div>
          {isLoading ? (
            <Loader2 className="mt-3 h-5 w-5 animate-spin text-indigo-500" />
          ) : roadmapProgressPct !== null ? (
            <>
              <p className="mt-2 text-2xl font-bold text-[var(--accent-text)]">
                {roadmapProgressPct}%
              </p>
              <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                {profile.learning_roadmaps.completed_items}/
                {profile.learning_roadmaps.total_items} tasks (
                {latestRoadmap?.target_role || `${roadmaps.length} roadmap(s)`})
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-xl font-bold text-[var(--text-primary)]">
                Not Created
              </p>
              <p className="mt-1 text-xs font-medium text-[var(--accent-text)]">
                Generate roadmap →
              </p>
            </>
          )}
        </Link>

        <Link
          to="/mock-interviews"
          className="cp-card group p-5 transition hover:border-indigo-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Mock Interviews
            </span>
            <MessageSquare className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
          </div>
          {isLoading ? (
            <Loader2 className="mt-3 h-5 w-5 animate-spin text-indigo-500" />
          ) : avgInterviewScore !== null && avgInterviewScore !== undefined ? (
            <>
              <p
                className={`mt-2 text-2xl font-bold ${
                  getScoreTone(avgInterviewScore).text
                }`}
              >
                {avgInterviewScore}
                <span className="text-sm font-normal text-[var(--text-muted)]">
                  /100
                </span>
              </p>
              <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                Avg across {completedInterviews.length} scored session(s)
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-xl font-bold text-[var(--text-primary)]">
                {interviews.length > 0 ? `${interviews.length} Started` : 'No Sessions'}
              </p>
              <p className="mt-1 text-xs font-medium text-[var(--accent-text)]">
                Practice interview →
              </p>
            </>
          )}
        </Link>
      </section>

      {/* Readiness Visualization & Profile Completeness */}
      <div className="mb-6 grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                <Activity className="h-3.5 w-3.5" />
                Placement Intelligence
              </span>
              <h2 className="mt-1 text-lg font-bold text-[var(--text-primary)]">
                Career Readiness Breakdown
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {readiness?.calculation_explanation ||
                  'Calculated deterministically from your completed platform modules.'}
              </p>
            </div>

            <Link
              to="/career-assistant"
              className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
            >
              Open Full Overview →
            </Link>
          </div>

          {isLoading ? (
            <div className="flex items-center gap-2 py-10 text-sm text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              <span>Computing readiness score...</span>
            </div>
          ) : (
            <div className="mt-5 grid items-center gap-6 sm:grid-cols-12">
              <div className="flex flex-col items-center justify-center sm:col-span-4">
                <ScoreRing
                  score={readiness?.overall_score ?? 0}
                  isAvailable={Boolean(readiness?.is_calculable)}
                  label="Readiness"
                  size={128}
                  strokeWidth={10}
                  toneLabels={{
                    high: 'Interview Ready',
                    medium: 'Building Momentum',
                    low: 'Early Stage',
                    pending: 'Pending Data',
                  }}
                />
              </div>
              <div className="sm:col-span-8">
                <ScoreBarChart
                  items={readinessChartItems}
                  emptyMessage="Complete any preparation module to compute your readiness chart."
                />
              </div>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Profile Completeness
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Complete all 5 steps for maximum AI personalization
              </p>
            </div>
            {profile?.completeness && (
              <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-text)]">
                {profile.completeness.completeness_percentage}%
              </span>
            )}
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-300"
              style={{
                width: `${profile?.completeness?.completeness_percentage ?? 0}%`,
              }}
            />
          </div>

          <ul className="mt-5 space-y-2">
            {COMPLETENESS_LINKS.map((mod) => {
              const done = Boolean(profile?.completeness?.[mod.key])
              return (
                <li key={mod.key}>
                  <Link
                    to={mod.to}
                    className="cp-card-subtle flex items-center justify-between px-3.5 py-2.5 text-xs transition hover:border-indigo-500/40 hover:bg-[var(--bg-hover)]"
                  >
                    <span className="flex items-center gap-2.5 font-medium text-[var(--text-primary)]">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-[var(--text-faint)]" />
                      )}
                      <span>{mod.label}</span>
                    </span>
                    <span className="font-semibold text-[var(--accent-text)]">
                      {done ? 'Review' : 'Start →'}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      {/* Application Pipeline & Deadlines */}
      <Card className="mb-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
              <ClipboardList className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              <span>Application Pipeline &amp; Deadlines</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Saved jobs, active interview stages, upcoming deadlines, and follow-up reminders
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/jobs/discover"
              className="cp-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Discover Jobs</span>
            </Link>
            <Link
              to="/applications"
              className="cp-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
            >
              <span>Open Tracker</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {!appAnalytics || appAnalytics.total_applications === 0 ? (
          <div className="cp-card-subtle flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                No tracked job applications yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Explore curated portals and remote openings in Job Discovery or add an application manually.
              </p>
            </div>
            <Link
              to="/applications"
              className="cp-btn-primary px-4 py-2 text-xs"
            >
              Add First Application
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {[
                { label: 'Saved', value: appAnalytics.saved_count },
                { label: 'Applied', value: appAnalytics.applied_count },
                { label: 'Screening', value: appAnalytics.screening_count },
                { label: 'Interviewing', value: appAnalytics.interviewing_count },
                { label: 'Offers', value: appAnalytics.offer_count },
                { label: 'Due ≤ 7d', value: appAnalytics.upcoming_deadlines_7d },
                { label: 'Overdue', value: appAnalytics.overdue_deadlines_count },
                { label: 'Follow-Ups', value: appAnalytics.follow_ups_due_count },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="cp-card-subtle px-3 py-2.5 text-center"
                >
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    {stat.label}
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-[var(--text-primary)]">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Proportional pipeline bar */}
            <div className="space-y-2">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                {APPLICATION_STATUS_LIST.map((stage) => {
                  const keyMap = {
                    saved: appAnalytics.saved_count,
                    applied: appAnalytics.applied_count,
                    screening: appAnalytics.screening_count,
                    interviewing: appAnalytics.interviewing_count,
                    offer: appAnalytics.offer_count,
                    rejected: appAnalytics.rejected_count,
                    withdrawn: appAnalytics.withdrawn_count,
                  }
                  const count = keyMap[stage.value] || 0
                  if (count === 0) return null
                  const pct = (count / appAnalytics.total_applications) * 100
                  return (
                    <div
                      key={stage.value}
                      title={`${stage.label}: ${count}`}
                      className={`h-full ${stage.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  )
                })}
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)]">
                <span>Total Tracked: {appAnalytics.total_applications}</span>
                <span>• Active Pipeline: {appAnalytics.active_pipeline_count}</span>
                <span>• Added (7d): {appAnalytics.applications_last_7d}</span>
              </div>
            </div>

            {/* Upcoming Deadlines & Follow-Ups */}
            {(() => {
              const upcomingItems = trackedApps
                .filter(
                  (a) =>
                    !['offer', 'rejected', 'withdrawn'].includes(a.status) &&
                    (a.deadline_at || a.follow_up_at)
                )
                .slice(0, 3)

              if (upcomingItems.length === 0) return null
              return (
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Next Deadlines &amp; Follow-Ups</span>
                  </p>
                  <div className="grid gap-2.5 md:grid-cols-3">
                    {upcomingItems.map((app) => {
                      const dBadge = getDeadlineBadge(app)
                      return (
                        <Link
                          key={app.id}
                          to={`/applications/${app.id}`}
                          className="cp-card-subtle flex flex-col justify-between gap-1.5 p-3 text-xs transition hover:border-indigo-500/40"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[var(--text-primary)]">
                              {app.job_title}
                            </p>
                            <p className="truncate text-[var(--text-muted)]">
                              {app.company_name}
                            </p>
                          </div>
                          {dBadge ? (
                            <span
                              className={`w-fit rounded-full border px-2 py-0.5 text-[10px] font-semibold ${dBadge.classes}`}
                            >
                              {dBadge.label}
                            </span>
                          ) : app.follow_up_at ? (
                            <span className="w-fit rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                              Follow-up: {formatShortDate(app.follow_up_at)}
                            </span>
                          ) : null}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )
            })()}
          </div>
        )}
      </Card>

      {/* Recent Activity & AI Recommendations / Action Plan Summary */}
      <div className="mb-8 grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Recent Activity
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Real saved history
            </span>
          </div>

          {isLoading ? (
            <div className="flex items-center gap-2 py-8 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              <span>Loading activity...</span>
            </div>
          ) : recentActivity.length === 0 ? (
            <div className="cp-card-subtle p-6 text-center">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No recorded activity yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Start by uploading your resume or running a skill gap evaluation.
              </p>
              <Link
                to="/resume-analysis"
                className="cp-btn-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <span>Analyze First Resume</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {recentActivity.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.id}>
                    <Link
                      to={item.to}
                      className="cp-card-subtle flex items-center justify-between gap-3 px-3.5 py-2.5 transition hover:border-indigo-500/40 hover:bg-[var(--bg-hover)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {new Date(item.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${item.badgeTone}`}
                      >
                        {item.meta}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-5 lg:col-span-5">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                <Target className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                Career Recommendations
              </h2>
              <Link
                to="/career-assistant/recommendations"
                className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
              >
                Explore →
              </Link>
            </div>

            {latestRec ? (
              <div className="cp-card-subtle p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      Top Recommended Role
                    </p>
                    <p className="mt-0.5 truncate text-sm font-bold text-[var(--text-primary)]">
                      {latestRec.top_role || 'Saved Recommendation Set'}
                    </p>
                  </div>
                  {latestRec.top_score !== null && (
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        getScoreTone(latestRec.top_score).badge
                      }`}
                    >
                      {latestRec.top_score}/100
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  {latestRec.recommendation_count} tailored role(s) in latest set
                  • {recommendations.length} saved set(s)
                </p>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                No career recommendations generated yet.{' '}
                <Link
                  to="/career-assistant/recommendations"
                  className="font-semibold text-[var(--accent-text)] hover:underline"
                >
                  Generate role matches
                </Link>{' '}
                from your profile.
              </p>
            )}
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                <ListTodo className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                Career Action Plan
              </h2>
              <Link
                to="/career-assistant/action-plan"
                className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
              >
                Open Plan →
              </Link>
            </div>

            {latestPlan ? (
              <div className="cp-card-subtle p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                    {latestPlan.title}
                  </p>
                  <span className="shrink-0 text-xs font-bold text-[var(--accent-text)]">
                    {latestPlan.completion_percentage}%
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${latestPlan.completion_percentage}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  {latestPlan.completed_items} of {latestPlan.total_items} action
                  items completed
                </p>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                No action plan created yet.{' '}
                <Link
                  to="/career-assistant/action-plan"
                  className="font-semibold text-[var(--accent-text)] hover:underline"
                >
                  Build prioritized action checklist
                </Link>
                .
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* Quick Launch All Modules */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
            <Sparkles className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            <span>Platform Modules</span>
          </h2>
          <Link
            to="/career-assistant"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Career Assistant Hub</span>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_MODULES.map((mod) => {
            const Icon = mod.icon
            return (
              <Link
                key={mod.id}
                to={mod.to}
                className="cp-card group flex flex-col justify-between p-5 transition hover:border-indigo-500/45"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-[var(--text-primary)]">
                      {mod.title}
                    </h3>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                    {mod.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs font-semibold text-[var(--accent-text)]">
                  <span>{mod.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            )
          })}
        </div>
      </section>
    </WorkspaceShell>
  )
}
