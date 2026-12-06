import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Compass,
  Info,
  ListTodo,
  Loader2,
  Map,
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
import { AppHeader } from '../components/AppHeader'
import { CareerSubNav } from '../components/CareerSubNav'

const MODULE_LINKS = [
  { key: 'resume', label: 'Resume Analysis', to: '/resume-analysis' },
  { key: 'job_matching', label: 'Job Matching', to: '/job-matching' },
  { key: 'skill_gap', label: 'Skill Gap Analysis', to: '/skill-gap' },
  { key: 'learning_roadmap', label: 'Learning Roadmap', to: '/learning-roadmap' },
  { key: 'mock_interview', label: 'Mock Interviews', to: '/mock-interviews' },
]

function getScoreTone(score) {
  if (score === null || score === undefined) {
    return {
      text: 'text-slate-400',
      bar: 'bg-slate-700',
      badge: 'border-slate-700 bg-slate-800 text-slate-300',
    }
  }
  if (score >= 75) {
    return {
      text: 'text-emerald-400',
      bar: 'bg-emerald-500',
      badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    }
  }
  if (score >= 50) {
    return {
      text: 'text-amber-400',
      bar: 'bg-amber-500',
      badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    }
  }
  return {
    text: 'text-rose-400',
    bar: 'bg-rose-500',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  }
}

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

  const readinessTone = getScoreTone(readiness?.overall_score)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="AI Career Assistant" />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <CareerSubNav />

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex min-h-[45vh] items-center justify-center">
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-5 py-3 text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
              <span>Aggregating your CareerPilot AI profile...</span>
            </div>
          </div>
        ) : (
          profile &&
          readiness && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30 p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      Centralized Career Intelligence
                    </span>
                    <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
                      Career Assistant Overview — {profile.full_name}
                    </h1>
                    <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
                      Unified guidance synthesized from your analyzed resume,
                      job matches, skill gaps, learning roadmap, and mock
                      interviews.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <Link
                      to="/career-assistant/chat"
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                    >
                      <Bot className="h-4 w-4" />
                      <span>Ask AI Assistant</span>
                    </Link>
                    <Link
                      to="/career-assistant/recommendations"
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                    >
                      <Compass className="h-4 w-4" />
                      <span>Recommendations</span>
                    </Link>
                    <Link
                      to="/career-assistant/action-plan"
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                    >
                      <ListTodo className="h-4 w-4" />
                      <span>Action Plan</span>
                    </Link>
                  </div>
                </div>
              </section>

              <div className="grid gap-6 lg:grid-cols-12">
                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 lg:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold text-white">
                        Career Readiness Score
                      </h2>
                      <p className="mt-1 text-xs text-slate-400">
                        Deterministic calculation across available modules (last
                        updated{' '}
                        {new Date(readiness.last_updated_at).toLocaleString()})
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950 px-5 py-3 text-center">
                      <p className="text-[11px] uppercase tracking-wider text-slate-400">
                        Readiness
                      </p>
                      <p
                        className={`mt-1 text-3xl font-bold ${readinessTone.text}`}
                      >
                        {readiness.is_calculable
                          ? `${readiness.overall_score}/100`
                          : 'N/A'}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-slate-300">
                    {readiness.calculation_explanation}
                  </p>

                  <div className="mt-5 space-y-3.5">
                    {readiness.components.map((comp) => {
                      const tone = getScoreTone(comp.score)
                      return (
                        <div
                          key={comp.key}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
                        >
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="font-semibold text-white">
                              {comp.label}{' '}
                              <span className="font-normal text-slate-400">
                                (Base {comp.base_weight}% • Active{' '}
                                {comp.effective_weight}%)
                              </span>
                            </span>
                            <span className={`font-bold ${tone.text}`}>
                              {comp.available ? `${comp.score}/100` : 'Pending'}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full ${tone.bar}`}
                              style={{ width: `${comp.score ?? 0}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-400">
                            {comp.details}
                          </p>
                        </div>
                      )
                    })}
                  </div>

                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{readiness.disclaimer}</span>
                  </div>
                </section>

                <section className="space-y-6 lg:col-span-5">
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-white">
                        Profile Completeness
                      </h2>
                      <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-0.5 text-xs font-semibold text-indigo-300">
                        {profile.completeness.completeness_percentage}% (
                        {profile.completeness.completed_modules}/
                        {profile.completeness.total_modules})
                      </span>
                    </div>

                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-500 transition-all"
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
                            className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs"
                          >
                            <span className="flex items-center gap-2 text-slate-200">
                              {done ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                              ) : (
                                <XCircle className="h-4 w-4 text-slate-500" />
                              )}
                              <span>{mod.label}</span>
                            </span>
                            <Link
                              to={mod.to}
                              className="font-semibold text-indigo-400 hover:text-indigo-300"
                            >
                              {done ? 'View' : 'Complete →'}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                    <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-white">
                      <MessageSquare className="h-4 w-4 text-indigo-400" />
                      Interview Performance Summary
                    </h2>
                    {profile.mock_interviews.has_interviews ? (
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                          <p className="text-slate-400">Avg Interview</p>
                          <p className="mt-1 text-lg font-bold text-white">
                            {profile.mock_interviews.average_interview_score ??
                              'N/A'}
                            {profile.mock_interviews.average_interview_score !==
                            null
                              ? '/100'
                              : ''}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                          <p className="text-slate-400">Technical Avg</p>
                          <p className="mt-1 text-lg font-bold text-indigo-300">
                            {profile.mock_interviews.technical_performance ??
                              'N/A'}
                            {profile.mock_interviews.technical_performance !==
                            null
                              ? '/100'
                              : ''}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                          <p className="text-slate-400">Communication Avg</p>
                          <p className="mt-1 text-lg font-bold text-emerald-300">
                            {profile.mock_interviews
                              .communication_performance ?? 'N/A'}
                            {profile.mock_interviews
                              .communication_performance !== null
                              ? '/100'
                              : ''}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                          <p className="text-slate-400">Sessions</p>
                          <p className="mt-1 text-lg font-bold text-slate-200">
                            {profile.mock_interviews.total_interviews}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        No mock interviews completed yet.{' '}
                        <Link
                          to="/mock-interviews"
                          className="text-indigo-400 hover:underline"
                        >
                          Start a practice session
                        </Link>
                        .
                      </p>
                    )}
                  </div>
                </section>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <h2 className="mb-3 text-sm font-semibold text-white">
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
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300"
                          >
                            {skill}
                          </span>
                        ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Analyze a resume to surface your verified skills.
                    </p>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <h2 className="mb-3 text-sm font-semibold text-white">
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
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300"
                          >
                            {skill}
                          </span>
                        ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Run Job Matching or Skill Gap Analysis to detect missing
                      skills.
                    </p>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                    <Map className="h-4 w-4 text-indigo-400" />
                    Current Learning Progress
                  </h2>
                  {profile.learning_roadmaps.has_roadmaps ? (
                    <div className="space-y-2 text-xs">
                      <p className="text-2xl font-bold text-indigo-300">
                        {profile.learning_roadmaps.overall_progress_percentage}%
                      </p>
                      <p className="text-slate-400">
                        {profile.learning_roadmaps.completed_items} of{' '}
                        {profile.learning_roadmaps.total_items} roadmap items
                        completed across {profile.learning_roadmaps.total_roadmaps}{' '}
                        roadmap(s).
                      </p>
                      <Link
                        to="/learning-roadmap"
                        className="inline-flex items-center gap-1 font-semibold text-indigo-400 hover:text-indigo-300"
                      >
                        <span>Continue Roadmap</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No learning roadmap created yet.{' '}
                      <Link
                        to="/learning-roadmap"
                        className="text-indigo-400 hover:underline"
                      >
                        Create a roadmap
                      </Link>
                      .
                    </p>
                  )}
                </section>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                      <Target className="h-4 w-4 text-indigo-400" />
                      Recommended Career Roles
                    </h2>
                    <Link
                      to="/career-assistant/recommendations"
                      className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                    >
                      Open Recommendations →
                    </Link>
                  </div>

                  {latestRecs?.data?.recommendations?.length > 0 ? (
                    <div className="space-y-2.5">
                      {latestRecs.data.recommendations
                        .slice(0, 3)
                        .map((rec, idx) => (
                          <div
                            key={`ov-rec-${idx}`}
                            className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3"
                          >
                            <span className="text-sm font-medium text-white">
                              {rec.role_title}
                            </span>
                            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                              {rec.suitability_score}/100
                            </span>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      No career recommendations generated yet.{' '}
                      <Link
                        to="/career-assistant/recommendations"
                        className="text-indigo-400 hover:underline"
                      >
                        Generate role recommendations
                      </Link>
                      .
                    </p>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                      <ListTodo className="h-4 w-4 text-indigo-400" />
                      Recommended Next Actions
                    </h2>
                    <Link
                      to="/career-assistant/action-plan"
                      className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                    >
                      Open Action Plan →
                    </Link>
                  </div>

                  {latestPlan?.items?.length > 0 ? (
                    <div className="space-y-2.5">
                      {latestPlan.items.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs"
                        >
                          <span
                            className={`truncate font-medium ${
                              item.is_completed
                                ? 'text-emerald-300 line-through'
                                : 'text-slate-200'
                            }`}
                          >
                            {item.title}
                          </span>
                          <span className="shrink-0 rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                            {item.priority}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      No action plan generated yet.{' '}
                      <Link
                        to="/career-assistant/action-plan"
                        className="text-indigo-400 hover:underline"
                      >
                        Generate your personalized action plan
                      </Link>
                      .
                    </p>
                  )}
                </section>
              </div>
            </div>
          )
        )}
      </main>
    </div>
  )
}
