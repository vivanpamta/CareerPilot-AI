import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  FolderGit2,
  History,
  Info,
  Lightbulb,
  Loader2,
  Sparkles,
} from 'lucide-react'
import {
  fetchCareerRecommendationDetail,
  fetchCareerRecommendations,
  generateCareerRecommendations,
  getApiErrorMessage,
} from '../api/client'
import { AppHeader } from '../components/AppHeader'
import { CareerSubNav } from '../components/CareerSubNav'

function getSuitabilityTone(score) {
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

export function CareerRecommendations() {
  const [history, setHistory] = useState([])
  const [activeRec, setActiveRec] = useState(null)
  const [isLoadingInit, setIsLoadingInit] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [loadingId, setLoadingId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const refreshHistory = useCallback(async () => {
    const list = await fetchCareerRecommendations()
    setHistory(list)
  }, [])

  useEffect(() => {
    let active = true
    fetchCareerRecommendations()
      .then(async (list) => {
        if (!active) return
        setHistory(list)
        if (list.length > 0) {
          const detail = await fetchCareerRecommendationDetail(list[0].id)
          if (active) setActiveRec(detail)
        }
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load career recommendations.')
        )
      })
      .finally(() => {
        if (active) setIsLoadingInit(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleGenerate = async () => {
    setErrorMessage('')
    setSuccessMessage('')
    setIsGenerating(true)
    try {
      const created = await generateCareerRecommendations()
      setActiveRec(created)
      setSuccessMessage('Generated personalized career recommendations.')
      await refreshHistory()
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not generate career recommendations.')
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSelectHistory = async (recId) => {
    setErrorMessage('')
    setSuccessMessage('')
    setLoadingId(recId)
    try {
      const detail = await fetchCareerRecommendationDetail(recId)
      setActiveRec(detail)
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to load recommendation set.')
      )
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="AI Career Recommendations" />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <CareerSubNav />

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Personalized Career Recommendations
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Evidence-based role suggestions grounded in your CareerPilot AI
              profile.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate Recommendations</span>
              </>
            )}
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-3">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Saved Sets
              </h2>
            </div>

            {isLoadingInit ? (
              <div className="flex items-center gap-2 py-4 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                <span>Loading...</span>
              </div>
            ) : history.length === 0 ? (
              <p className="text-xs text-slate-500">
                No recommendation sets saved yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {history.map((item) => {
                  const isSelected = activeRec?.id === item.id
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectHistory(item.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? 'border-indigo-500 bg-indigo-500/10'
                            : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {item.top_role || 'Career Set'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(item.created_at).toLocaleDateString()} •{' '}
                            {item.recommendation_count} roles
                          </p>
                        </div>
                        {loadingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                        ) : (
                          item.top_score !== null && (
                            <span className="shrink-0 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                              {item.top_score}
                            </span>
                          )
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </aside>

          <div className="lg:col-span-9">
            {!activeRec ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center">
                <Compass className="h-12 w-12 text-slate-600" />
                <h2 className="mt-4 text-lg font-semibold text-white">
                  No Recommendations Yet
                </h2>
                <p className="mt-2 max-w-md text-sm text-slate-400">
                  Click &quot;Generate Recommendations&quot; to analyze your
                  profile evidence and rank suitable career roles.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <p className="text-sm leading-relaxed text-slate-200">
                    {activeRec.data.profile_basis_summary}
                  </p>
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{activeRec.data.disclaimer}</span>
                  </div>
                </section>

                {activeRec.data.recommendations.map((rec, idx) => {
                  const tone = getSuitabilityTone(rec.suitability_score)
                  return (
                    <section
                      key={`rec-${idx}`}
                      className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                            Recommendation #{idx + 1}
                          </span>
                          <h2 className="mt-1 text-xl font-bold text-white">
                            {rec.role_title}
                          </h2>
                        </div>

                        <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-center">
                          <p className="text-[11px] uppercase tracking-wider text-slate-400">
                            Suitability Estimate
                          </p>
                          <p className={`text-2xl font-bold ${tone.text}`}>
                            {rec.suitability_score}/100
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${tone.bar}`}
                          style={{ width: `${rec.suitability_score}%` }}
                        />
                      </div>

                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        <div>
                          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Why Recommended
                          </h3>
                          <ul className="space-y-1.5 text-xs text-slate-300">
                            {rec.reasons.map((r, rIdx) => (
                              <li key={`r-${idx}-${rIdx}`}>• {r}</li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                            <Lightbulb className="h-3.5 w-3.5 text-indigo-400" />
                            Recommended Next Actions
                          </h3>
                          <ul className="space-y-1.5 text-xs text-slate-300">
                            {rec.recommended_next_actions.map((a, aIdx) => (
                              <li key={`a-${idx}-${aIdx}`}>• {a}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 border-t border-slate-800 pt-4 md:grid-cols-3">
                        <div>
                          <h4 className="mb-2 text-xs font-semibold text-emerald-300">
                            Relevant Existing Skills
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {rec.relevant_existing_skills.map((s, sIdx) => (
                              <span
                                key={`es-${idx}-${sIdx}`}
                                className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div>
                          <h4 className="mb-2 text-xs font-semibold text-rose-300">
                            Missing Skills
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {rec.missing_skills.map((s, sIdx) => (
                              <span
                                key={`ms-${idx}-${sIdx}`}
                                className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-300"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div>
                          <h4 className="mb-2 text-xs font-semibold text-amber-300">
                            Skills to Improve
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {rec.skills_to_improve.map((s, sIdx) => (
                              <span
                                key={`is-${idx}-${sIdx}`}
                                className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {rec.suggested_portfolio_projects?.length > 0 && (
                        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                            <FolderGit2 className="h-3.5 w-3.5" />
                            Suggested Portfolio Projects
                          </h4>
                          <ul className="space-y-1 text-xs text-slate-300">
                            {rec.suggested_portfolio_projects.map((p, pIdx) => (
                              <li key={`p-${idx}-${pIdx}`}>• {p}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
