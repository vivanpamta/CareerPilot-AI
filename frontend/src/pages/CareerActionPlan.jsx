import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  History,
  ListTodo,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import {
  fetchCareerActionPlan,
  fetchCareerActionPlans,
  generateCareerActionPlan,
  getApiErrorMessage,
  toggleCareerActionItem,
} from '../api/client'
import { AppHeader } from '../components/AppHeader'
import { CareerSubNav } from '../components/CareerSubNav'

function getPriorityStyle(priority) {
  if (priority === 'High') {
    return 'border-rose-500/30 bg-rose-500/10 text-rose-300'
  }
  if (priority === 'Medium') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-300'
  }
  return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
}

export function CareerActionPlan() {
  const [plans, setPlans] = useState([])
  const [activePlan, setActivePlan] = useState(null)
  const [filter, setFilter] = useState('all')

  const [isLoadingInit, setIsLoadingInit] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [loadingPlanId, setLoadingPlanId] = useState(null)
  const [togglingItemId, setTogglingItemId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const refreshPlans = useCallback(async () => {
    const list = await fetchCareerActionPlans()
    setPlans(list)
  }, [])

  useEffect(() => {
    let active = true
    fetchCareerActionPlans()
      .then(async (list) => {
        if (!active) return
        setPlans(list)
        if (list.length > 0) {
          const detail = await fetchCareerActionPlan(list[0].id)
          if (active) setActivePlan(detail)
        }
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load career action plans.')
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
      const created = await generateCareerActionPlan()
      setActivePlan(created)
      const carried = created.carried_over_completed_count || 0
      setSuccessMessage(
        carried > 0
          ? `Generated updated action plan (${carried} matching completed item(s) carried over, and previous plans preserved).`
          : 'Generated personalized career action plan (previous plans preserved).'
      )
      await refreshPlans()
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not generate career action plan.')
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSelectPlan = async (planId) => {
    setErrorMessage('')
    setSuccessMessage('')
    setLoadingPlanId(planId)
    try {
      const detail = await fetchCareerActionPlan(planId)
      setActivePlan(detail)
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to load selected action plan.')
      )
    } finally {
      setLoadingPlanId(null)
    }
  }

  const handleToggleItem = async (item) => {
    setErrorMessage('')
    setTogglingItemId(item.id)
    try {
      const res = await toggleCareerActionItem(item.id, !item.is_completed)
      setActivePlan((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          total_items: res.total_items,
          completed_items: res.completed_items,
          completion_percentage: res.completion_percentage,
          items: prev.items.map((existing) =>
            existing.id === item.id ? res.item : existing
          ),
        }
      })
      setPlans((prev) =>
        prev.map((p) =>
          p.id === res.plan_id
            ? {
                ...p,
                total_items: res.total_items,
                completed_items: res.completed_items,
                completion_percentage: res.completion_percentage,
              }
            : p
        )
      )
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to update action item status.')
      )
    } finally {
      setTogglingItemId(null)
    }
  }

  const filteredItems = useMemo(() => {
    if (!activePlan?.items) return []
    if (filter === 'pending') {
      return activePlan.items.filter((i) => !i.is_completed)
    }
    if (filter === 'completed') {
      return activePlan.items.filter((i) => i.is_completed)
    }
    return activePlan.items
  }, [activePlan, filter])

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="Personalized Career Action Plan" />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <CareerSubNav />

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Career Action Plan
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Prioritized immediate actions, technical goals, portfolio projects,
              and interview prep—with saved progress.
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
                <span>Generating Plan...</span>
              </>
            ) : (
              <>
                {activePlan ? (
                  <RefreshCw className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>
                  {activePlan ? 'Regenerate Action Plan' : 'Generate Action Plan'}
                </span>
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
                Saved Plans
              </h2>
            </div>

            {isLoadingInit ? (
              <div className="flex items-center gap-2 py-4 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                <span>Loading...</span>
              </div>
            ) : plans.length === 0 ? (
              <p className="text-xs text-slate-500">
                No action plans created yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {plans.map((p) => {
                  const isSelected = activePlan?.id === p.id
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectPlan(p.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? 'border-indigo-500 bg-indigo-500/10'
                            : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {p.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {p.completed_items}/{p.total_items} done
                          </p>
                        </div>
                        {loadingPlanId === p.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                        ) : (
                          <span className="shrink-0 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                            {p.completion_percentage}%
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </aside>

          <div className="lg:col-span-9">
            {!activePlan ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center">
                <ListTodo className="h-12 w-12 text-slate-600" />
                <h2 className="mt-4 text-lg font-semibold text-white">
                  No Action Plan Yet
                </h2>
                <p className="mt-2 max-w-md text-sm text-slate-400">
                  Click &quot;Generate Action Plan&quot; to build an ordered
                  checklist tailored to your resume, skill gaps, and interview
                  history.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs text-indigo-300">
                        {activePlan.model_used}
                      </span>
                      <h2 className="mt-2.5 text-xl font-bold text-white">
                        {activePlan.title}
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-300">
                        {activePlan.summary}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950 px-5 py-3 text-center">
                      <p className="text-[11px] uppercase tracking-wider text-slate-400">
                        Overall Progress
                      </p>
                      <p className="mt-1 text-3xl font-bold text-indigo-400">
                        {activePlan.completion_percentage}%
                      </p>
                      <p className="text-xs text-slate-400">
                        {activePlan.completed_items} of {activePlan.total_items}{' '}
                        completed
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
                      style={{ width: `${activePlan.completion_percentage}%` }}
                    />
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {[
                      { id: 'all', label: `All (${activePlan.total_items})` },
                      {
                        id: 'pending',
                        label: `Pending (${
                          activePlan.total_items - activePlan.completed_items
                        })`,
                      },
                      {
                        id: 'completed',
                        label: `Completed (${activePlan.completed_items})`,
                      },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          filter === tab.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </section>

                <div className="space-y-3.5">
                  {filteredItems.length === 0 ? (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
                      No action items match this filter.
                    </div>
                  ) : (
                    filteredItems.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-2xl border p-5 transition ${
                          item.is_completed
                            ? 'border-emerald-500/30 bg-emerald-500/5'
                            : 'border-slate-800 bg-slate-900/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <label className="flex cursor-pointer items-start gap-3">
                            <input
                              type="checkbox"
                              checked={item.is_completed}
                              disabled={togglingItemId === item.id}
                              onChange={() => handleToggleItem(item)}
                              className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                            />
                            <div>
                              <span
                                className={`text-sm font-semibold ${
                                  item.is_completed
                                    ? 'text-emerald-300 line-through'
                                    : 'text-white'
                                }`}
                              >
                                {item.item_order}. {item.title}
                              </span>
                              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                                {item.description}
                              </p>
                            </div>
                          </label>

                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${getPriorityStyle(
                                item.priority
                              )}`}
                            >
                              {item.priority}
                            </span>
                            <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                              {item.category}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-xs text-slate-300">
                              <Clock className="h-3 w-3" />
                              {item.estimated_duration}
                            </span>
                          </div>
                        </div>

                        {item.related_skill_or_role && (
                          <p className="mt-3 pl-7 text-[11px] text-indigo-300">
                            Related focus: {item.related_skill_or_role}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
