import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  FileText,
  History,
  Info,
  Loader2,
  Map,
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
import { AppHeader } from '../components/AppHeader'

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

function getPriorityBadge(priority) {
  if (priority === 'High') {
    return 'border-rose-500/30 bg-rose-500/10 text-rose-300'
  }
  if (priority === 'Medium') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-300'
  }
  return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
}

function SkillItemCard({ title, items, emptyText, accentClass }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <h3 className={`mb-3 text-base font-semibold ${accentClass}`}>{title}</h3>
      {items && items.length > 0 ? (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={`${title}-${idx}`}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  {item.skill}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-xs font-medium ${getPriorityBadge(
                    item.priority
                  )}`}
                >
                  {item.priority} Priority
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                {item.evidence_or_reason}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">{emptyText}</p>
      )}
    </div>
  )
}

export function SkillGapAnalyzer() {
  const navigate = useNavigate()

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
        if (Array.isArray(roleItems) && roleItems.length > 0) {
          setRoles(roleItems)
          setSelectedRole(roleItems[0])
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
  }, [])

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
      setSuccessMessage(`Skill gap evaluation completed for "${result.target_role}".`)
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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="Skill Gap Analysis" />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Skill Gap Analysis
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Evaluate your resume against industry target roles or a custom role
            to uncover gaps, priorities, and project ideas.
          </p>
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
          <div className="space-y-6 lg:col-span-4">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-300">
                Evaluate Target Role
              </h2>

              {isLoadingInit ? (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  <span>Loading resumes and roles...</span>
                </div>
              ) : resumes.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-300">
                  <p>Analyze a resume first to evaluate role skill gaps.</p>
                  <Link
                    to="/resume-analysis"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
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
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Select Analyzed Resume
                    </label>
                    <select
                      id="gap-resume-select"
                      value={selectedResumeId}
                      onChange={(e) => setSelectedResumeId(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    >
                      {resumes.map((res) => (
                        <option key={res.id} value={res.id}>
                          {res.original_filename} ({res.overall_score}/100)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="gap-role-select"
                        className="text-xs font-medium text-slate-300"
                      >
                        Target Role
                      </label>
                      <button
                        type="button"
                        onClick={() => setUseCustomRole((prev) => !prev)}
                        className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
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
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />
                    ) : (
                      <select
                        id="gap-role-select"
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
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
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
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
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="mb-3 flex items-center gap-2">
                <History className="h-4 w-4 text-indigo-400" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                  Skill Gap History
                </h2>
              </div>

              {history.length === 0 ? (
                <p className="text-sm text-slate-500">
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
                              ? 'border-indigo-500 bg-indigo-500/10'
                              : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-200">
                              {item.target_role}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {item.resume_filename}
                            </p>
                          </div>
                          {loadingDetailId === item.id ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-400" />
                          ) : (
                            <span className="shrink-0 rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                              {item.is_custom_role ? 'Custom' : 'Role'}
                            </span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="lg:col-span-8">
            {!activeAnalysis || !analysis ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center">
                <Compass className="h-12 w-12 text-slate-600" />
                <h2 className="mt-4 text-lg font-semibold text-white">
                  No Skill Gap Report Selected
                </h2>
                <p className="mt-2 max-w-md text-sm text-slate-400">
                  Choose a resume and target role on the left to identify your
                  existing strengths, missing skills, and project ideas.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                          Resume: {activeAnalysis.resume_filename}
                        </span>
                        <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs text-indigo-300">
                          {activeAnalysis.model_used}
                        </span>
                      </div>
                      <h2 className="mt-2.5 text-xl font-bold text-white">
                        Target Role: {activeAnalysis.target_role}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-slate-300">
                        {analysis.role_overview}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateRoadmap}
                      disabled={isGeneratingRoadmap}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
                    >
                      {isGeneratingRoadmap ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Generating Roadmap...</span>
                        </>
                      ) : (
                        <>
                          <Map className="h-4 w-4" />
                          <span>Generate Learning Roadmap</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{analysis.disclaimer}</span>
                  </div>
                </section>

                <div className="grid gap-5 md:grid-cols-2">
                  <SkillItemCard
                    title="Existing Skills Possessed"
                    items={analysis.existing_skills}
                    emptyText="No direct matching skills identified yet."
                    accentClass="text-emerald-400"
                  />
                  <SkillItemCard
                    title="Missing Technical Skills"
                    items={analysis.missing_skills}
                    emptyText="No missing technical skills identified."
                    accentClass="text-rose-400"
                  />
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <SkillItemCard
                    title="Skills Needing Improvement"
                    items={analysis.skills_to_improve}
                    emptyText="No partially demonstrated skills flagged for improvement."
                    accentClass="text-amber-400"
                  />
                  <SkillItemCard
                    title="Important Tools & Technologies"
                    items={analysis.important_tools_and_technologies}
                    emptyText="No additional tools listed."
                    accentClass="text-indigo-400"
                  />
                </div>

                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-indigo-400" />
                    <h3 className="text-base font-semibold text-white">
                      Recommended Projects to Demonstrate Skills
                    </h3>
                  </div>

                  {analysis.recommended_projects?.length > 0 ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      {analysis.recommended_projects.map((proj, idx) => (
                        <div
                          key={`proj-${idx}`}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                        >
                          <h4 className="font-semibold text-white">
                            {proj.title}
                          </h4>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                            {proj.description}
                          </p>
                          {proj.skills_demonstrated?.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {proj.skills_demonstrated.map((skill, sIdx) => (
                                <span
                                  key={`p-${idx}-s-${sIdx}`}
                                  className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300"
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
                    <p className="text-sm text-slate-500">
                      No project recommendations provided.
                    </p>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
