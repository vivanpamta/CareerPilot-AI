import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Compass,
  FileText,
  History,
  Info,
  Loader2,
  Map as MapIcon,
  Sparkles,
  Wrench,
} from 'lucide-react'
import {
  analyzeSkillGap,
  fetchPredefinedRoles,
  fetchResumeHistory,
  fetchSkillGapAnalysis,
  fetchSkillGapHistory,
  generateRoadmap,
  getApiErrorMessage,
} from '../api/client'
import { WorkspaceShell } from '../components/WorkspaceShell'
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

function SkillItemCard({ title, items, emptyText, accentClass }) {
  return (
    <Card padding="p-5">
      <h3 className={`mb-3 text-base font-bold ${accentClass}`}>{title}</h3>
      {items && items.length > 0 ? (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div key={`${title}-${idx}`} className="cp-card-subtle p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {item.skill}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getPriorityTone(
                    item.priority
                  )}`}
                >
                  {item.priority} Priority
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                {item.evidence_or_reason}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--text-muted)]">{emptyText}</p>
      )}
    </Card>
  )
}

export function SkillGapAnalyzer() {
  const navigate = useNavigate()
  const location = useLocation()
  const navState = location.state || null

  const [resumes, setResumes] = useState([])
  const [roles, setRoles] = useState(FALLBACK_ROLES)
  const [history, setHistory] = useState([])
  const [activeAnalysis, setActiveAnalysis] = useState(null)

  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [selectedRole, setSelectedRole] = useState(FALLBACK_ROLES[0])
  const [useCustomRole, setUseCustomRole] = useState(false)
  const [customRoleInput, setCustomRoleInput] = useState('')

  const [isLoadingInit, setIsLoadingInit] = useState(true)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isGeneratingRoadmap, setIsGeneratingRoadmap] = useState(false)
  const [loadingDetailId, setLoadingDetailId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const refreshHistory = useCallback(async () => {
    const items = await fetchSkillGapHistory()
    setHistory(items)
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      fetchResumeHistory(),
      fetchPredefinedRoles().catch(() => FALLBACK_ROLES),
      fetchSkillGapHistory(),
    ])
      .then(async ([resumeItems, roleItems, gapItems]) => {
        if (!active) return
        setResumes(resumeItems)
        if (resumeItems.length > 0) {
          setSelectedResumeId(String(resumeItems[0].id))
        }
        const validRoles =
          Array.isArray(roleItems) && roleItems.length > 0
            ? roleItems
            : FALLBACK_ROLES
        setRoles(validRoles)

        const prefillRole = (navState?.prefillRole || '').trim()
        if (prefillRole) {
          const matched = validRoles.find(
            (r) => r.toLowerCase() === prefillRole.toLowerCase()
          )
          if (matched) {
            setSelectedRole(matched)
            setUseCustomRole(false)
          } else {
            setUseCustomRole(true)
            setCustomRoleInput(prefillRole)
          }
        } else {
          setSelectedRole(validRoles[0])
        }
        setHistory(gapItems)
        if (gapItems.length > 0) {
          const detail = await fetchSkillGapAnalysis(gapItems[0].id)
          if (active) setActiveAnalysis(detail)
        }
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load Skill Gap workspace.')
        )
      })
      .finally(() => {
        if (active) setIsLoadingInit(false)
      })

    return () => {
      active = false
    }
  }, [navState])

  const handleAnalyze = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')

    if (!selectedResumeId) {
      setErrorMessage('Please select a previously analyzed resume.')
      return
    }

    const targetRole = useCustomRole ? customRoleInput.trim() : selectedRole
    if (targetRole.length < 2) {
      setErrorMessage('Please enter a target role (at least 2 characters).')
      return
    }

    setIsAnalyzing(true)
    try {
      const result = await analyzeSkillGap({
        resumeAnalysisId: Number(selectedResumeId),
        targetRole,
        isCustomRole: useCustomRole,
      })
      setActiveAnalysis(result)
      setSuccessMessage(
        `Skill gap evaluation completed for "${result.target_role}".`
      )
      await refreshHistory()
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not complete skill gap analysis.')
      )
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleSelectHistory = async (analysisId) => {
    setErrorMessage('')
    setSuccessMessage('')
    setLoadingDetailId(analysisId)
    try {
      const detail = await fetchSkillGapAnalysis(analysisId)
      setActiveAnalysis(detail)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to load skill gap report.')
      )
    } finally {
      setLoadingDetailId(null)
    }
  }

  const handleGenerateRoadmap = async () => {
    if (!activeAnalysis) return
    setErrorMessage('')
    setIsGeneratingRoadmap(true)
    try {
      const roadmap = await generateRoadmap({
        skillGapAnalysisId: activeAnalysis.id,
      })
      navigate('/learning-roadmap', {
        state: { createdRoadmapId: roadmap.id },
      })
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not generate learning roadmap.')
      )
    } finally {
      setIsGeneratingRoadmap(false)
    }
  }

  const analysis = activeAnalysis?.analysis

  return (
    <WorkspaceShell subtitle="Skill Gap Analysis">
      <PageHeader
        eyebrow="Role Readiness"
        title="Skill Gap Analysis"
        description="Evaluate your resume against industry target roles or a custom career goal to surface missing competencies and portfolio project ideas."
      />

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <Card padding="p-5">
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Evaluate Target Role
            </h2>

            {isLoadingInit ? (
              <div className="flex items-center gap-2 py-4 text-sm text-[var(--text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                <span>Loading resumes and roles...</span>
              </div>
            ) : resumes.length === 0 ? (
              <div className="cp-card-subtle p-4 text-sm text-[var(--text-secondary)]">
                <p>Analyze a resume first to evaluate role skill gaps.</p>
                <Link
                  to="/resume-analysis"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Go to Resume Analysis</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleAnalyze} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="gap-resume-select"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Select Analyzed Resume
                  </label>
                  <select
                    id="gap-resume-select"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  >
                    {resumes.map((res) => (
                      <option key={res.id} value={res.id}>
                        {res.original_filename} ({res.overall_score}/100)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor={useCustomRole ? 'gap-custom-role' : 'gap-role-select'}
                      className="text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Target Role
                    </label>
                    <button
                      type="button"
                      onClick={() => setUseCustomRole((prev) => !prev)}
                      className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      {useCustomRole
                        ? 'Choose predefined role'
                        : 'Enter custom role'}
                    </button>
                  </div>

                  {useCustomRole ? (
                    <input
                      id="gap-custom-role"
                      type="text"
                      value={customRoleInput}
                      onChange={(e) => setCustomRoleInput(e.target.value)}
                      placeholder="e.g. Cloud Security Engineer"
                      className="cp-input px-3 py-2.5"
                    />
                  ) : (
                    <select
                      id="gap-role-select"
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
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="cp-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Analyzing Gaps...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Analyze Skill Gaps</span>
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
                Skill Gap History
              </h2>
            </div>

            {history.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                No skill gap reports yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {history.map((item) => {
                  const isSelected = activeAnalysis?.id === item.id
                  return (
                    <li key={item.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectHistory(item.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            handleSelectHistory(item.id)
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
                            {item.target_role}
                          </p>
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            {item.resume_filename}
                          </p>
                        </div>
                        {loadingDetailId === item.id ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-500" />
                        ) : (
                          <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                            {item.is_custom_role ? 'Custom' : 'Role'}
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
          {!activeAnalysis || !analysis ? (
            <EmptyState
              icon={Compass}
              title="No Skill Gap Report Selected"
              description="Choose a resume and target role on the left to evaluate existing competencies, missing skills, and capstone project recommendations."
            />
          ) : (
            <div className="space-y-6">
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                        Resume: {activeAnalysis.resume_filename}
                      </span>
                      <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                        {activeAnalysis.model_used}
                      </span>
                    </div>
                    <h2 className="mt-3 text-xl font-bold text-[var(--text-primary)]">
                      Target Role: {activeAnalysis.target_role}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {analysis.role_overview}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateRoadmap}
                    disabled={isGeneratingRoadmap}
                    className="cp-btn-primary inline-flex shrink-0 items-center gap-2 px-4 py-2.5 text-sm"
                  >
                    {isGeneratingRoadmap ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Generating Roadmap...</span>
                      </>
                    ) : (
                      <>
                        <MapIcon className="h-4 w-4" />
                        <span>Generate Learning Roadmap</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>

                <div className="cp-card-subtle mt-5 flex items-start gap-2.5 p-3 text-xs text-[var(--text-muted)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{analysis.disclaimer}</span>
                </div>
              </Card>

              <div className="grid gap-5 md:grid-cols-2">
                <SkillItemCard
                  title="Existing Skills Possessed"
                  items={analysis.existing_skills}
                  emptyText="No direct matching skills identified yet."
                  accentClass="text-emerald-700 dark:text-emerald-400"
                />
                <SkillItemCard
                  title="Missing Technical Skills"
                  items={analysis.missing_skills}
                  emptyText="No missing technical skills identified."
                  accentClass="text-rose-700 dark:text-rose-400"
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <SkillItemCard
                  title="Skills Needing Improvement"
                  items={analysis.skills_to_improve}
                  emptyText="No partially demonstrated skills flagged for improvement."
                  accentClass="text-amber-700 dark:text-amber-400"
                />
                <SkillItemCard
                  title="Important Tools & Technologies"
                  items={analysis.important_tools_and_technologies}
                  emptyText="No additional tools listed."
                  accentClass="text-indigo-700 dark:text-indigo-400"
                />
              </div>

              <Card>
                <div className="mb-4 flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Recommended Projects to Demonstrate Skills
                  </h3>
                </div>

                {analysis.recommended_projects?.length > 0 ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    {analysis.recommended_projects.map((proj, idx) => (
                      <div key={`proj-${idx}`} className="cp-card-subtle p-4">
                        <h4 className="font-semibold text-[var(--text-primary)]">
                          {proj.title}
                        </h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                          {proj.description}
                        </p>
                        {proj.skills_demonstrated?.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {proj.skills_demonstrated.map((skill, sIdx) => (
                              <span
                                key={`p-${idx}-s-${sIdx}`}
                                className="rounded-md border border-indigo-500/25 bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--text-muted)]">
                    No project recommendations provided.
                  </p>
                )}
              </Card>
            </div>
          )}
        </div>
      </div>
    </WorkspaceShell>
  )
}
