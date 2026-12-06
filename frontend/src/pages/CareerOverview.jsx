import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Compass,
  Info,
  ListTodo,
  Map as MapIcon,
  MessageSquare,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react'
import {
  fetchCareerActionPlan,
  fetchCareerActionPlans,
  fetchCareerProfile,
  fetchCareerReadiness,
  fetchCareerRecommendationDetail,
  fetchCareerRecommendations,
  getApiErrorMessage,
} from '../api/client'
import { CareerSubNav } from '../components/CareerSubNav'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { ScoreRing } from '../components/ui/DataVisuals'
import {
  AlertBanner,
  Card,
  LoadingState,
  MetricBar,
} from '../components/ui/PagePrimitives'
import { getScoreTone } from '../components/ui/themeTones'

const MODULE_LINKS = [
  { key: 'resume', label: 'Resume Analysis', to: '/resume-analysis' },
  { key: 'job_matching', label: 'Job Matching', to: '/job-matching' },
  { key: 'skill_gap', label: 'Skill Gap Analysis', to: '/skill-gap' },
  { key: 'learning_roadmap', label: 'Learning Roadmap', to: '/learning-roadmap' },
  { key: 'mock_interview', label: 'Mock Interviews', to: '/mock-interviews' },
]

export function CareerOverview() {
  const [profile, setProfile] = useState(null)
  const [readiness, setReadiness] = useState(null)
  const [latestRecs, setLatestRecs] = useState(null)
  const [latestPlan, setLatestPlan] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      fetchCareerProfile(),
      fetchCareerReadiness(),
      fetchCareerRecommendations().catch(() => []),
      fetchCareerActionPlans().catch(() => []),
    ])
      .then(async ([profData, readData, recList, planList]) => {
        if (!active) return
        setProfile(profData)
        setReadiness(readData)

        if (recList.length > 0) {
          const recDetail = await fetchCareerRecommendationDetail(
            recList[0].id
          ).catch(() => null)
          if (active) setLatestRecs(recDetail)
        }
        if (planList.length > 0) {
          const planDetail = await fetchCareerActionPlan(planList[0].id).catch(
            () => null
          )
          if (active) setLatestPlan(planDetail)
        }
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load Career Overview.')
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <WorkspaceShell subtitle="AI Career Assistant">
      <CareerSubNav />

      <AlertBanner type="error" message={errorMessage} />

      {isLoading ? (
        <LoadingState message="Aggregating your CareerPilot AI profile..." />
      ) : (
        profile &&
        readiness && (
          <div className="space-y-6">
            <Card padding="p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Centralized Career Intelligence
                  </span>
                  <h1 className="mt-3 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
                    Career Assistant Overview — {profile.full_name}
                  </h1>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
                    Unified guidance synthesized from your analyzed resume, job
                    matches, skill gaps, learning roadmap, and mock interviews.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Link
                    to="/career-assistant/chat"
                    className="cp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs"
                  >
                    <Bot className="h-4 w-4" />
                    <span>Ask AI Assistant</span>
                  </Link>
                  <Link
                    to="/career-assistant/recommendations"
                    className="cp-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs"
                  >
                    <Compass className="h-4 w-4" />
                    <span>Recommendations</span>
                  </Link>
                  <Link
                    to="/career-assistant/action-plan"
                    className="cp-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs"
                  >
                    <ListTodo className="h-4 w-4" />
                    <span>Action Plan</span>
                  </Link>
                </div>
              </div>
            </Card>

            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">
                      Career Readiness Score
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Deterministic calculation across available modules (last
                      updated{' '}
                      {new Date(readiness.last_updated_at).toLocaleString()})
                    </p>
                    <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {readiness.calculation_explanation}
                    </p>
                  </div>

                  <div className="cp-card-subtle flex shrink-0 items-center justify-center px-4 py-3">
                    <ScoreRing
                      score={readiness.overall_score ?? 0}
                      isAvailable={Boolean(readiness.is_calculable)}
                      label="Readiness"
                      size={104}
                      strokeWidth={9}
                    />
                  </div>
                </div>

                <div className="mt-5 space-y-3.5">
                  {readiness.components.map((comp) => (
                    <MetricBar
                      key={comp.key}
                      label={comp.label}
                      sublabel={`(Base ${comp.base_weight}% • Active ${comp.effective_weight}%)`}
                      score={comp.available ? comp.score : null}
                      showPending
                      helperText={comp.details}
                    />
                  ))}
                </div>

                <div className="cp-card-subtle mt-4 flex items-start gap-2.5 p-3 text-xs text-[var(--text-muted)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{readiness.disclaimer}</span>
                </div>
              </Card>

              <div className="space-y-6 lg:col-span-5">
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      Profile Completeness
                    </h2>
                    <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-3 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                      {profile.completeness.completeness_percentage}% (
                      {profile.completeness.completed_modules}/
                      {profile.completeness.total_modules})
                    </span>
                  </div>

                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all"
                      style={{
                        width: `${profile.completeness.completeness_percentage}%`,
                      }}
                    />
                  </div>

                  <ul className="mt-4 space-y-2">
                    {MODULE_LINKS.map((mod) => {
                      const done = Boolean(profile.completeness[mod.key])
                      return (
                        <li
                          key={mod.key}
                          className="cp-card-subtle flex items-center justify-between px-3.5 py-2.5 text-xs"
                        >
                          <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <XCircle className="h-4 w-4 text-[var(--text-faint)]" />
                            )}
                            <span>{mod.label}</span>
                          </span>
                          <Link
                            to={mod.to}
                            className="font-semibold text-[var(--accent-text)] hover:underline"
                          >
                            {done ? 'View' : 'Complete →'}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </Card>

                <Card>
                  <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                    <MessageSquare className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                    Interview Performance Summary
                  </h2>
                  {profile.mock_interviews.has_interviews ? (
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="cp-card-subtle p-3">
                        <p className="text-[var(--text-muted)]">Avg Interview</p>
                        <p className="mt-1 text-lg font-bold text-[var(--text-primary)]">
                          {profile.mock_interviews.average_interview_score ??
                            'N/A'}
                          {profile.mock_interviews.average_interview_score !==
                          null
                            ? '/100'
                            : ''}
                        </p>
                      </div>
                      <div className="cp-card-subtle p-3">
                        <p className="text-[var(--text-muted)]">Technical Avg</p>
                        <p className="mt-1 text-lg font-bold text-[var(--accent-text)]">
                          {profile.mock_interviews.technical_performance ??
                            'N/A'}
                          {profile.mock_interviews.technical_performance !== null
                            ? '/100'
                            : ''}
                        </p>
                      </div>
                      <div className="cp-card-subtle p-3">
                        <p className="text-[var(--text-muted)]">
                          Communication Avg
                        </p>
                        <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                          {profile.mock_interviews.communication_performance ??
                            'N/A'}
                          {profile.mock_interviews.communication_performance !==
                          null
                            ? '/100'
                            : ''}
                        </p>
                      </div>
                      <div className="cp-card-subtle p-3">
                        <p className="text-[var(--text-muted)]">Sessions</p>
                        <p className="mt-1 text-lg font-bold text-[var(--text-primary)]">
                          {profile.mock_interviews.total_interviews}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      No mock interviews completed yet.{' '}
                      <Link
                        to="/mock-interviews"
                        className="font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        Start a practice session
                      </Link>
                      .
                    </p>
                  )}
                </Card>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <Card padding="p-5">
                <h2 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                  Strongest Skills
                </h2>
                {profile.resume.technical_skills.length > 0 ||
                profile.skill_gap.existing_skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(
                      new Set([
                        ...profile.resume.technical_skills,
                        ...profile.skill_gap.existing_skills,
                      ])
                    )
                      .slice(0, 12)
                      .map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          {skill}
                        </span>
                      ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    Analyze a resume to surface your verified skills.
                  </p>
                )}
              </Card>

              <Card padding="p-5">
                <h2 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                  Important Skill Gaps
                </h2>
                {profile.skill_gap.missing_skills.length > 0 ||
                profile.job_matching.frequently_missing_skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(
                      new Set([
                        ...profile.skill_gap.missing_skills,
                        ...profile.job_matching.frequently_missing_skills,
                      ])
                    )
                      .slice(0, 12)
                      .map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300"
                        >
                          {skill}
                        </span>
                      ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    Run Job Matching or Skill Gap Analysis to detect missing
                    skills.
                  </p>
                )}
              </Card>

              <Card padding="p-5">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <MapIcon className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                  Current Learning Progress
                </h2>
                {profile.learning_roadmaps.has_roadmaps ? (
                  <div className="space-y-2 text-xs">
                    <p className="text-2xl font-bold text-[var(--accent-text)]">
                      {profile.learning_roadmaps.overall_progress_percentage}%
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {profile.learning_roadmaps.completed_items} of{' '}
                      {profile.learning_roadmaps.total_items} roadmap items
                      completed across {profile.learning_roadmaps.total_roadmaps}{' '}
                      roadmap(s).
                    </p>
                    <Link
                      to="/learning-roadmap"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      <span>Continue Roadmap</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No learning roadmap created yet.{' '}
                    <Link
                      to="/learning-roadmap"
                      className="font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      Create a roadmap
                    </Link>
                    .
                  </p>
                )}
              </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                    <Target className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                    Recommended Career Roles
                  </h2>
                  <Link
                    to="/career-assistant/recommendations"
                    className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    Open Recommendations →
                  </Link>
                </div>

                {latestRecs?.data?.recommendations?.length > 0 ? (
                  <div className="space-y-2.5">
                    {latestRecs.data.recommendations.slice(0, 3).map((rec, idx) => (
                      <div
                        key={`ov-rec-${idx}`}
                        className="cp-card-subtle flex items-center justify-between px-4 py-3"
                      >
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {rec.role_title}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            getScoreTone(rec.suitability_score).badge
                          }`}
                        >
                          {rec.suitability_score}/100
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No career recommendations generated yet.{' '}
                    <Link
                      to="/career-assistant/recommendations"
                      className="font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      Generate role recommendations
                    </Link>
                    .
                  </p>
                )}
              </Card>

              <Card>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                    <ListTodo className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                    Recommended Next Actions
                  </h2>
                  <Link
                    to="/career-assistant/action-plan"
                    className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    Open Action Plan →
                  </Link>
                </div>

                {latestPlan?.items?.length > 0 ? (
                  <div className="space-y-2.5">
                    {latestPlan.items.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="cp-card-subtle flex items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <span
                          className={`truncate font-semibold ${
                            item.is_completed
                              ? 'text-emerald-700 line-through dark:text-emerald-300'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          {item.priority}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No action plan generated yet.{' '}
                    <Link
                      to="/career-assistant/action-plan"
                      className="font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      Generate your personalized action plan
                    </Link>
                    .
                  </p>
                )}
              </Card>
            </div>
          </div>
        )
      )}
    </WorkspaceShell>
  )
}
