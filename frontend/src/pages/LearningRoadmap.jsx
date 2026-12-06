import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Clock,
  Compass,
  FolderGit2,
  History,
  ListChecks,
  Loader2,
  Map as MapIcon,
  Sparkles,
} from 'lucide-react'
import {
  fetchPredefinedRoles,
  fetchResumeHistory,
  fetchRoadmap,
  fetchRoadmaps,
  fetchSkillGapHistory,
  generateRoadmap,
  getApiErrorMessage,
  toggleRoadmapItem,
} from '../api/client'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { ScoreRing } from '../components/ui/DataVisuals'
import {
  AlertBanner,
  Card,
  EmptyState,
  PageHeader,
} from '../components/ui/PagePrimitives'
import { getPriorityTone } from '../components/ui/themeTones'

const FALLBACK_ROLES = [
  'Python Developer',
  'Java Developer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Data Analyst',
  'Data Scientist',
  'Machine Learning Engineer',
  'Software Engineer',
  'DevOps Engineer',
]

export function LearningRoadmap() {
  const location = useLocation()
  const initialRoadmapId = location.state?.createdRoadmapId || null

  const [roadmaps, setRoadmaps] = useState([])
  const [activeRoadmap, setActiveRoadmap] = useState(null)
  const [skillGaps, setSkillGaps] = useState([])
  const [resumes, setResumes] = useState([])
  const [roles, setRoles] = useState(FALLBACK_ROLES)

  const [sourceMode, setSourceMode] = useState('skill_gap')
  const [selectedSkillGapId, setSelectedSkillGapId] = useState('')
  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [selectedRole, setSelectedRole] = useState(FALLBACK_ROLES[0])

  const [isLoadingInit, setIsLoadingInit] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [loadingRoadmapId, setLoadingRoadmapId] = useState(null)
  const [togglingItemId, setTogglingItemId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const refreshRoadmapList = useCallback(async () => {
    const list = await fetchRoadmaps()
    setRoadmaps(list)
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      fetchRoadmaps(),
      fetchSkillGapHistory(),
      fetchResumeHistory(),
      fetchPredefinedRoles().catch(() => FALLBACK_ROLES),
    ])
      .then(async ([rmList, gapList, resumeList, roleList]) => {
        if (!active) return
        setRoadmaps(rmList)
        setSkillGaps(gapList)
        setResumes(resumeList)

        if (gapList.length > 0) {
          setSelectedSkillGapId(String(gapList[0].id))
          setSourceMode('skill_gap')
        } else {
          setSourceMode('resume')
        }
        if (resumeList.length > 0) {
          setSelectedResumeId(String(resumeList[0].id))
        }
        if (Array.isArray(roleList) && roleList.length > 0) {
          setRoles(roleList)
          setSelectedRole(roleList[0])
        }

        const targetId = initialRoadmapId || rmList[0]?.id
        if (targetId) {
          const detail = await fetchRoadmap(targetId)
          if (active) setActiveRoadmap(detail)
        }
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load learning roadmaps.')
        )
      })
      .finally(() => {
        if (active) setIsLoadingInit(false)
      })

    return () => {
      active = false
    }
  }, [initialRoadmapId])

  const handleGenerate = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')

    let payload = null
    if (sourceMode === 'skill_gap') {
      if (!selectedSkillGapId) {
        setErrorMessage('Please select a Skill Gap Analysis first.')
        return
      }
      payload = { skillGapAnalysisId: Number(selectedSkillGapId) }
    } else {
      if (!selectedResumeId) {
        setErrorMessage('Please select a Resume Analysis first.')
        return
      }
      payload = {
        resumeAnalysisId: Number(selectedResumeId),
        targetRole: selectedRole,
      }
    }

    setIsGenerating(true)
    try {
      const created = await generateRoadmap(payload)
      setActiveRoadmap(created)
      setSuccessMessage(`Generated roadmap "${created.title}".`)
      await refreshRoadmapList()
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not generate learning roadmap.')
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSelectRoadmap = async (roadmapId) => {
    setErrorMessage('')
    setSuccessMessage('')
    setLoadingRoadmapId(roadmapId)
    try {
      const detail = await fetchRoadmap(roadmapId)
      setActiveRoadmap(detail)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to load selected roadmap.')
      )
    } finally {
      setLoadingRoadmapId(null)
    }
  }

  const handleToggleItem = async (item) => {
    setErrorMessage('')
    setTogglingItemId(item.id)
    try {
      const res = await toggleRoadmapItem(item.id, !item.is_completed)
      setActiveRoadmap((prev) => {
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
      setRoadmaps((prev) =>
        prev.map((rm) =>
          rm.id === res.roadmap_id
            ? {
                ...rm,
                total_items: res.total_items,
                completed_items: res.completed_items,
                completion_percentage: res.completion_percentage,
              }
            : rm
        )
      )
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to update roadmap progress.')
      )
    } finally {
      setTogglingItemId(null)
    }
  }

  const groupedStages = useMemo(() => {
    if (!activeRoadmap?.items) return []
    const stageMap = new Map()
    for (const item of activeRoadmap.items) {
      if (!stageMap.has(item.stage_order)) {
        stageMap.set(item.stage_order, {
          stageOrder: item.stage_order,
          stageName: item.stage_name,
          items: [],
        })
      }
      stageMap.get(item.stage_order).items.push(item)
    }
    return Array.from(stageMap.values()).sort(
      (a, b) => a.stageOrder - b.stageOrder
    )
  }, [activeRoadmap])

  return (
    <WorkspaceShell subtitle="Personalized Learning Roadmap">
      <PageHeader
        eyebrow="Study Planner"
        title="Personalized Learning Roadmap"
        description="Follow a structured 5-stage study plan generated from your skill gaps and persist progress across sessions."
      />

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <Card padding="p-5">
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Create Learning Roadmap
            </h2>

            {isLoadingInit ? (
              <div className="flex items-center gap-2 py-4 text-sm text-[var(--text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                <span>Loading workspace...</span>
              </div>
            ) : skillGaps.length === 0 && resumes.length === 0 ? (
              <div className="cp-card-subtle p-4 text-sm text-[var(--text-secondary)]">
                <p>
                  Run a Resume Analysis or Skill Gap Analysis first to generate
                  a personalized roadmap.
                </p>
                <Link
                  to="/skill-gap"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>Go to Skill Gap Analysis</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleGenerate} className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                  <button
                    type="button"
                    disabled={skillGaps.length === 0}
                    onClick={() => setSourceMode('skill_gap')}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      sourceMode === 'skill_gap'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-40'
                    }`}
                  >
                    From Skill Gap
                  </button>
                  <button
                    type="button"
                    disabled={resumes.length === 0}
                    onClick={() => setSourceMode('resume')}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      sourceMode === 'resume'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-40'
                    }`}
                  >
                    From Resume
                  </button>
                </div>

                {sourceMode === 'skill_gap' ? (
                  <div>
                    <label
                      htmlFor="roadmap-gap-select"
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Skill Gap Report
                    </label>
                    <select
                      id="roadmap-gap-select"
                      value={selectedSkillGapId}
                      onChange={(e) => setSelectedSkillGapId(e.target.value)}
                      className="cp-input px-3 py-2.5"
                    >
                      {skillGaps.map((gap) => (
                        <option key={gap.id} value={gap.id}>
                          {gap.target_role} ({gap.resume_filename})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <>
                    <div>
                      <label
                        htmlFor="roadmap-resume-select"
                        className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Select Resume
                      </label>
                      <select
                        id="roadmap-resume-select"
                        value={selectedResumeId}
                        onChange={(e) => setSelectedResumeId(e.target.value)}
                        className="cp-input px-3 py-2.5"
                      >
                        {resumes.map((res) => (
                          <option key={res.id} value={res.id}>
                            {res.original_filename}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="roadmap-role-select"
                        className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Target Role
                      </label>
                      <select
                        id="roadmap-role-select"
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value)}
                        className="cp-input px-3 py-2.5"
                      >
                        {roles.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={isGenerating}
                  className="cp-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Building Roadmap...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Generate Roadmap</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </Card>

          <Card padding="p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Saved Roadmaps
              </h2>
            </div>

            {roadmaps.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                No learning roadmaps generated yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {roadmaps.map((rm) => {
                  const isSelected = activeRoadmap?.id === rm.id
                  return (
                    <li key={rm.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectRoadmap(rm.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            handleSelectRoadmap(rm.id)
                          }
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 transition ${
                          isSelected
                            ? 'border-indigo-500 bg-[var(--accent-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {rm.target_role}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {rm.completed_items}/{rm.total_items} completed
                          </p>
                        </div>

                        {loadingRoadmapId === rm.id ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-500" />
                        ) : (
                          <span className="shrink-0 rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-text)]">
                            {rm.completion_percentage}%
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="lg:col-span-8">
          {!activeRoadmap ? (
            <EmptyState
              icon={MapIcon}
              title="No Learning Roadmap Selected"
              description="Generate a roadmap from a Skill Gap report or pick a saved roadmap on the left to start tracking progress."
            />
          ) : (
            <div className="space-y-6">
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                        Role: {activeRoadmap.target_role}
                      </span>
                      <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                        {activeRoadmap.model_used}
                      </span>
                    </div>
                    <h2 className="mt-3 text-xl font-bold text-[var(--text-primary)]">
                      {activeRoadmap.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {activeRoadmap.summary}
                    </p>
                    <p className="mt-2 text-xs font-medium text-[var(--text-muted)]">
                      {activeRoadmap.completed_items} of{' '}
                      {activeRoadmap.total_items} roadmap milestones completed
                    </p>

                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all"
                        style={{
                          width: `${activeRoadmap.completion_percentage}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="cp-card-subtle flex shrink-0 items-center justify-center px-5 py-3">
                    <ScoreRing
                      score={activeRoadmap.completion_percentage}
                      label="Complete"
                      toneLabels={{
                        high: 'On Track',
                        medium: 'In Progress',
                        low: 'Getting Started',
                      }}
                      size={98}
                      strokeWidth={8}
                    />
                  </div>
                </div>
              </Card>

              <div className="space-y-5">
                {groupedStages.map((stage) => {
                  const stageDone = stage.items.filter(
                    (i) => i.is_completed
                  ).length
                  return (
                    <Card key={stage.stageOrder}>
                      <div className="mb-4 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-text)]">
                            {stage.stageOrder}
                          </span>
                          <h3 className="text-base font-bold text-[var(--text-primary)]">
                            {stage.stageName}
                          </h3>
                        </div>
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                          {stageDone}/{stage.items.length} done
                        </span>
                      </div>

                      <div className="space-y-3.5">
                        {stage.items.map((item) => (
                          <div
                            key={item.id}
                            className={`rounded-xl border p-4 transition ${
                              item.is_completed
                                ? 'border-emerald-500/35 bg-emerald-500/8'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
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
                                    {item.skill_name}
                                  </span>
                                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                                    {item.why_important}
                                  </p>
                                </div>
                              </label>

                              <div className="flex shrink-0 items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getPriorityTone(
                                    item.priority
                                  )}`}
                                >
                                  {item.priority}
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                                  <Clock className="h-3 w-3" />
                                  {item.estimated_duration}
                                </span>
                              </div>
                            </div>

                            <div className="mt-3 grid gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                              <div>
                                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                                  <ListChecks className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                                  Practical Exercises
                                </p>
                                <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                                  {item.practical_exercises?.map((ex, idx) => (
                                    <li key={`ex-${item.id}-${idx}`}>• {ex}</li>
                                  ))}
                                </ul>
                              </div>

                              <div>
                                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                                  <FolderGit2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                  Project Suggestions
                                </p>
                                <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                                  {item.project_suggestions?.map((pr, idx) => (
                                    <li key={`pr-${item.id}-${idx}`}>• {pr}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </WorkspaceShell>
  )
}
