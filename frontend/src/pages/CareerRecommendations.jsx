import { useCallback, useEffect, useState } from 'react'
import {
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
import { CareerSubNav } from '../components/CareerSubNav'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { ScoreRing } from '../components/ui/DataVisuals'
import {
  AlertBanner,
  Card,
  EmptyState,
  PageHeader,
} from '../components/ui/PagePrimitives'
import { getScoreTone } from '../components/ui/themeTones'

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
    <WorkspaceShell subtitle="AI Career Recommendations">
      <CareerSubNav />

      <PageHeader
        eyebrow="Role Discovery"
        title="Personalized Career Recommendations"
        description="Evidence-based role suggestions synthesized from your analyzed resume, skills, and placement history."
        actions={
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="cp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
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
        }
      />

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card padding="p-5" className="lg:col-span-3">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Saved Sets
            </h2>
          </div>

          {isLoadingInit ? (
            <div className="flex items-center gap-2 py-4 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              <span>Loading...</span>
            </div>
          ) : history.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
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
                          ? 'border-indigo-500 bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {item.top_role || 'Career Set'}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {new Date(item.created_at).toLocaleDateString()} •{' '}
                          {item.recommendation_count} roles
                        </p>
                      </div>
                      {loadingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                      ) : (
                        item.top_score !== null && (
                          <span className="shrink-0 rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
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
        </Card>

        <div className="lg:col-span-9">
          {!activeRec ? (
            <EmptyState
              icon={Compass}
              title="No Recommendations Yet"
              description='Click "Generate Recommendations" to analyze your profile evidence and rank suitable career roles.'
            />
          ) : (
            <div className="space-y-6">
              <Card padding="p-5">
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {activeRec.data.profile_basis_summary}
                </p>
                <div className="cp-card-subtle mt-3 flex items-start gap-2.5 p-3 text-xs text-[var(--text-muted)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{activeRec.data.disclaimer}</span>
                </div>
              </Card>

              {activeRec.data.recommendations.map((rec, idx) => {
                const tone = getScoreTone(rec.suitability_score)
                return (
                  <Card key={`rec-${idx}`}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">
                          Recommendation #{idx + 1}
                        </span>
                        <h2 className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                          {rec.role_title}
                        </h2>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                          <div
                            className={`h-full rounded-full ${tone.bar}`}
                            style={{ width: `${rec.suitability_score}%` }}
                          />
                        </div>
                      </div>

                      <div className="cp-card-subtle flex shrink-0 items-center justify-center px-4 py-2.5">
                        <ScoreRing
                          score={rec.suitability_score}
                          label="Suitability"
                          size={88}
                          strokeWidth={8}
                        />
                      </div>
                    </div>

                    <div className="mt-5 grid gap-4 md:grid-cols-2">
                      <div>
                        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Why Recommended
                        </h3>
                        <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {rec.reasons.map((r, rIdx) => (
                            <li key={`r-${idx}-${rIdx}`}>• {r}</li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          <Lightbulb className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                          Recommended Next Actions
                        </h3>
                        <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {rec.recommended_next_actions.map((a, aIdx) => (
                            <li key={`a-${idx}-${aIdx}`}>• {a}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 border-t border-[var(--border-subtle)] pt-4 md:grid-cols-3">
                      <div>
                        <h4 className="mb-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          Relevant Existing Skills
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          {rec.relevant_existing_skills.map((s, sIdx) => (
                            <span
                              key={`es-${idx}-${sIdx}`}
                              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h4 className="mb-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                          Missing Skills
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          {rec.missing_skills.map((s, sIdx) => (
                            <span
                              key={`ms-${idx}-${sIdx}`}
                              className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h4 className="mb-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                          Skills to Improve
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          {rec.skills_to_improve.map((s, sIdx) => (
                            <span
                              key={`is-${idx}-${sIdx}`}
                              className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {rec.suggested_portfolio_projects?.length > 0 && (
                      <div className="cp-card-subtle mt-4 p-4">
                        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)]">
                          <FolderGit2 className="h-3.5 w-3.5" />
                          Suggested Portfolio Projects
                        </h4>
                        <ul className="space-y-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {rec.suggested_portfolio_projects.map((p, pIdx) => (
                            <li key={`p-${idx}-${pIdx}`}>• {p}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </WorkspaceShell>
  )
}
