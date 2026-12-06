import { useCallback, useEffect, useMemo, useState } from 'react'
import {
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
import { CareerSubNav } from '../components/CareerSubNav'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { ScoreRing } from '../components/ui/DataVisuals'
import {
  AlertBanner,
  Card,
  EmptyState,
  PageHeader,
} from '../components/ui/PagePrimitives'
import { getPriorityTone } from '../components/ui/themeTones'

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
    <WorkspaceShell subtitle="Personalized Career Action Plan">
      <CareerSubNav />

      <PageHeader
        eyebrow="Execution Checklist"
        title="Career Action Plan"
        description="Prioritized immediate actions, technical goals, portfolio projects, and interview prep—with persistent progress tracking."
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
        }
      />

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card padding="p-5" className="lg:col-span-3">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Saved Plans
            </h2>
          </div>

          {isLoadingInit ? (
            <div className="flex items-center gap-2 py-4 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              <span>Loading...</span>
            </div>
          ) : plans.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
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
                          ? 'border-indigo-500 bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {p.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {p.completed_items}/{p.total_items} done
                        </p>
                      </div>
                      {loadingPlanId === p.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                      ) : (
                        <span className="shrink-0 rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                          {p.completion_percentage}%
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <div className="lg:col-span-9">
          {!activePlan ? (
            <EmptyState
              icon={ListTodo}
              title="No Action Plan Yet"
              description='Click "Generate Action Plan" to build an ordered checklist tailored to your resume, skill gaps, and interview history.'
            />
          ) : (
            <div className="space-y-6">
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-5">
                  <div className="min-w-0 flex-1">
                    <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                      {activePlan.model_used}
                    </span>
                    <h2 className="mt-2.5 text-xl font-bold text-[var(--text-primary)]">
                      {activePlan.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {activePlan.summary}
                    </p>
                    <p className="mt-2 text-xs font-medium text-[var(--text-muted)]">
                      {activePlan.completed_items} of {activePlan.total_items}{' '}
                      items completed
                    </p>

                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all"
                        style={{ width: `${activePlan.completion_percentage}%` }}
                      />
                    </div>
                  </div>

                  <div className="cp-card-subtle flex shrink-0 items-center justify-center px-4 py-2.5">
                    <ScoreRing
                      score={activePlan.completion_percentage}
                      label="Completed"
                      toneLabels={{
                        high: 'Great Momentum',
                        medium: 'In Progress',
                        low: 'Just Starting',
                      }}
                      size={94}
                      strokeWidth={8}
                    />
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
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
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        filter === tab.id
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </Card>

              <div className="space-y-3.5">
                {filteredItems.length === 0 ? (
                  <Card className="text-center text-sm text-[var(--text-muted)]">
                    No action items match this filter.
                  </Card>
                ) : (
                  filteredItems.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-5 transition ${
                        item.is_completed
                          ? 'border-emerald-500/35 bg-emerald-500/8'
                          : 'cp-card'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <label className="flex cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={item.is_completed}
                            disabled={togglingItemId === item.id}
                            onChange={() => handleToggleItem(item)}
                            className="mt-1 h-4 w-4 rounded border-[var(--border-strong)] accent-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <span
                              className={`text-sm font-semibold ${
                                item.is_completed
                                  ? 'text-emerald-700 line-through dark:text-emerald-300'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {item.item_order}. {item.title}
                            </span>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                              {item.description}
                            </p>
                          </div>
                        </label>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getPriorityTone(
                              item.priority
                            )}`}
                          >
                            {item.priority}
                          </span>
                          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                            {item.category}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                            <Clock className="h-3 w-3" />
                            {item.estimated_duration}
                          </span>
                        </div>
                      </div>

                      {item.related_skill_or_role && (
                        <p className="mt-3 pl-7 text-[11px] font-medium text-[var(--accent-text)]">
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
    </WorkspaceShell>
  )
}
