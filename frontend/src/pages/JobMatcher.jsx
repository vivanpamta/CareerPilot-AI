import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  FileText,
  History,
  Info,
  Lightbulb,
  Loader2,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
import {
  deleteJobMatch,
  fetchJobMatch,
  fetchJobMatchHistory,
  fetchResumeHistory,
  getApiErrorMessage,
  matchJob,
} from '../api/client'
import { AppHeader } from '../components/AppHeader'
import { ConfirmDialog } from '../components/ConfirmDialog'

const RUBRIC_CRITERIA = [
  { key: 'technical_skills_match', label: 'Technical Skills Match', weight: 40 },
  {
    key: 'relevant_projects_and_experience',
    label: 'Projects & Experience',
    weight: 25,
  },
  {
    key: 'education_and_qualifications',
    label: 'Education & Qualifications',
    weight: 15,
  },
  {
    key: 'job_specific_requirements',
    label: 'Job-Specific Requirements',
    weight: 10,
  },
  {
    key: 'resume_relevance_and_evidence',
    label: 'Resume Evidence & Relevance',
    weight: 10,
  },
]

function getScoreTone(score) {
  if (score >= 75) {
    return {
      text: 'text-emerald-400',
      bar: 'bg-emerald-500',
      badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
      label: 'Strong Alignment',
    }
  }
  if (score >= 50) {
    return {
      text: 'text-amber-400',
      bar: 'bg-amber-500',
      badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
      label: 'Moderate Alignment',
    }
  }
  return {
    text: 'text-rose-400',
    bar: 'bg-rose-500',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    label: 'Low Alignment',
  }
}

function SkillPillGroup({ title, items, emptyText, toneClass }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <h3 className="mb-3 text-sm font-semibold text-white">{title}</h3>
      {items && items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((skill, idx) => (
            <span
              key={`${title}-${idx}`}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${toneClass}`}
            >
              {skill}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-500">{emptyText}</p>
      )}
    </div>
  )
}

function ListSection({ title, items, emptyText, icon: Icon, iconClass }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-3 flex items-center gap-2">
        <Icon className={`h-4 w-4 ${iconClass}`} />
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      {items && items.length > 0 ? (
        <ul className="space-y-2 text-sm text-slate-300">
          {items.map((item, idx) => (
            <li key={`${title}-${idx}`} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-slate-500">{emptyText}</p>
      )}
    </div>
  )
}

export function JobMatcher() {
  const [resumes, setResumes] = useState([])
  const [history, setHistory] = useState([])
  const [activeMatch, setActiveMatch] = useState(null)

  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [jobDescription, setJobDescription] = useState('')

  const [isLoadingInit, setIsLoadingInit] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loadingMatchId, setLoadingMatchId] = useState(null)
  const [pendingDeleteMatch, setPendingDeleteMatch] = useState(null)
  const [deletingMatchId, setDeletingMatchId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const refreshHistory = useCallback(async () => {
    const items = await fetchJobMatchHistory()
    setHistory(items)
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([fetchResumeHistory(), fetchJobMatchHistory()])
      .then(async ([resumeItems, matchItems]) => {
        if (!active) return
        setResumes(resumeItems)
        if (resumeItems.length > 0) {
          setSelectedResumeId(String(resumeItems[0].id))
        }
        setHistory(matchItems)
        if (matchItems.length > 0) {
          const detail = await fetchJobMatch(matchItems[0].id)
          if (active) setActiveMatch(detail)
        }
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load job matching workspace.')
        )
      })
      .finally(() => {
        if (active) setIsLoadingInit(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')

    if (!selectedResumeId) {
      setErrorMessage('Please select a previously analyzed resume first.')
      return
    }
    if (jobTitle.trim().length < 2) {
      setErrorMessage('Please enter a valid job title (at least 2 characters).')
      return
    }
    if (jobDescription.trim().length < 30) {
      setErrorMessage(
        'Please paste a complete job description (at least 30 characters).'
      )
      return
    }

    setIsSubmitting(true)
    try {
      const result = await matchJob({
        resumeAnalysisId: Number(selectedResumeId),
        jobTitle: jobTitle.trim(),
        companyName: companyName.trim() || null,
        jobDescription: jobDescription.trim(),
      })
      setActiveMatch(result)
      setSuccessMessage(
        `Completed compatibility analysis for "${result.job_title}".`
      )
      await refreshHistory()
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not analyze job compatibility.')
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSelectHistory = async (matchId) => {
    setErrorMessage('')
    setSuccessMessage('')
    setLoadingMatchId(matchId)
    try {
      const detail = await fetchJobMatch(matchId)
      setActiveMatch(detail)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to load saved job match.')
      )
    } finally {
      setLoadingMatchId(null)
    }
  }

  const requestDeleteHistory = (event, item) => {
    event.stopPropagation()
    setPendingDeleteMatch(item)
  }

  const confirmDeleteHistory = async () => {
    if (!pendingDeleteMatch) return
    const matchId = pendingDeleteMatch.id
    setErrorMessage('')
    setSuccessMessage('')
    setDeletingMatchId(matchId)
    try {
      await deleteJobMatch(matchId)
      setHistory((prev) => prev.filter((item) => item.id !== matchId))
      if (activeMatch?.id === matchId) {
        setActiveMatch(null)
      }
      setSuccessMessage('Job match deleted from history.')
      setPendingDeleteMatch(null)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to delete job match record.')
      )
    } finally {
      setDeletingMatchId(null)
    }
  }

  const analysis = activeMatch?.analysis
  const overallTone = activeMatch
    ? getScoreTone(activeMatch.overall_score)
    : null

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="AI Job Matching" />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            AI Job Matching
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Compare your analyzed resume against a specific job description
            using a transparent weighted rubric.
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
                Match Against a Job
              </h2>

              {isLoadingInit ? (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  <span>Loading your resumes...</span>
                </div>
              ) : resumes.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-300">
                  <p>
                    You need at least one analyzed resume before running a job
                    match.
                  </p>
                  <Link
                    to="/resume-analysis"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Upload & Analyze a Resume</span>
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div>
                    <label
                      htmlFor="job-resume-select"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Select Analyzed Resume
                    </label>
                    <select
                      id="job-resume-select"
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
                    <label
                      htmlFor="job-title-input"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Job Title *
                    </label>
                    <input
                      id="job-title-input"
                      type="text"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="e.g. Junior Backend Developer"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="job-company-input"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Company Name (Optional)
                    </label>
                    <input
                      id="job-company-input"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. CloudStack Labs"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="job-description-input"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Job Description *
                    </label>
                    <textarea
                      id="job-description-input"
                      rows={6}
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                      placeholder="Paste the complete job requirements, skills, and qualifications..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Evaluating Match...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Analyze Compatibility</span>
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
                  Match History
                </h2>
              </div>

              {history.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No job matches saved yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {history.map((item) => {
                    const tone = getScoreTone(item.overall_score)
                    const isSelected = activeMatch?.id === item.id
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
                              {item.job_title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {item.company_name
                                ? `${item.company_name} • `
                                : ''}
                              {item.resume_filename}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${tone.badge}`}
                            >
                              {item.overall_score}/100
                            </span>
                            {loadingMatchId === item.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                            ) : (
                              <button
                                type="button"
                                aria-label={`Delete match ${item.job_title}`}
                                disabled={deletingMatchId === item.id}
                                onClick={(e) => requestDeleteHistory(e, item)}
                                className="rounded-lg p-1 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="lg:col-span-8">
            {!activeMatch || !analysis ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center">
                <Briefcase className="h-12 w-12 text-slate-600" />
                <h2 className="mt-4 text-lg font-semibold text-white">
                  No Job Match Selected
                </h2>
                <p className="mt-2 max-w-md text-sm text-slate-400">
                  Select a resume and paste a job description on the left to
                  compute your rubric-based compatibility score.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                          Resume: {activeMatch.resume_filename}
                        </span>
                        <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs text-indigo-300">
                          {activeMatch.model_used}
                        </span>
                      </div>
                      <h2 className="mt-2.5 text-xl font-bold text-white">
                        {activeMatch.job_title}
                        {activeMatch.company_name
                          ? ` — ${activeMatch.company_name}`
                          : ''}
                      </h2>
                      <p className="mt-1 text-xs text-slate-400">
                        Evaluated on{' '}
                        {new Date(activeMatch.created_at).toLocaleString()}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950 px-5 py-3 text-center">
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                        Compatibility Score
                      </p>
                      <p
                        className={`mt-1 text-3xl font-bold ${overallTone.text}`}
                      >
                        {activeMatch.overall_score}
                        <span className="text-base font-normal text-slate-500">
                          /100
                        </span>
                      </p>
                      <span
                        className={`mt-1 inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${overallTone.badge}`}
                      >
                        {overallTone.label}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${overallTone.bar}`}
                      style={{ width: `${activeMatch.overall_score}%` }}
                    />
                  </div>

                  <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{analysis.disclaimer}</span>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <h3 className="mb-4 text-base font-semibold text-white">
                    Weighted Rubric Breakdown & Deduction Notes
                  </h3>
                  <div className="space-y-4">
                    {RUBRIC_CRITERIA.map(({ key, label, weight }) => {
                      const score = activeMatch.component_scores?.[key] ?? 0
                      const deduction =
                        analysis.component_deductions?.[key] || ''
                      const tone = getScoreTone(score)
                      return (
                        <div
                          key={key}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                        >
                          <div className="mb-1.5 flex items-center justify-between text-sm">
                            <span className="font-medium text-white">
                              {label}{' '}
                              <span className="text-xs text-slate-400">
                                ({weight}% weight)
                              </span>
                            </span>
                            <span className={`font-semibold ${tone.text}`}>
                              {score}/100
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full ${tone.bar}`}
                              style={{ width: `${score}%` }}
                            />
                          </div>
                          {deduction && (
                            <p className="mt-2 text-xs leading-relaxed text-slate-400">
                              {deduction}
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>

                <div className="grid gap-5 md:grid-cols-2">
                  <SkillPillGroup
                    title="Matching Technical Skills"
                    items={analysis.matching_technical_skills}
                    emptyText="No direct technical skill matches identified."
                    toneClass="border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  />
                  <SkillPillGroup
                    title="Missing Technical Skills"
                    items={analysis.missing_technical_skills}
                    emptyText="No missing technical skills flagged."
                    toneClass="border-rose-500/30 bg-rose-500/10 text-rose-300"
                  />
                </div>

                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <h3 className="mb-3 text-sm font-semibold text-white">
                    Partially Matching Skills
                  </h3>
                  {analysis.partially_matching_skills?.length > 0 ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      {analysis.partially_matching_skills.map((item, idx) => (
                        <div
                          key={`partial-${idx}`}
                          className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 text-xs"
                        >
                          <p className="font-semibold text-amber-300">
                            {item.skill}
                          </p>
                          <p className="mt-1 text-slate-300">
                            <strong className="text-slate-200">Evidence:</strong>{' '}
                            {item.resume_evidence}
                          </p>
                          <p className="mt-1 text-slate-400">
                            <strong className="text-slate-300">Gap:</strong>{' '}
                            {item.gap_note}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No partially matching skills identified.
                    </p>
                  )}
                </section>

                <div className="grid gap-5 md:grid-cols-2">
                  <ListSection
                    title="Matching Qualifications"
                    items={analysis.matching_qualifications}
                    emptyText="No matching qualifications listed."
                    icon={CheckCircle2}
                    iconClass="text-emerald-400"
                  />
                  <ListSection
                    title="Relevant Projects & Experience"
                    items={analysis.relevant_projects_and_experience}
                    emptyText="No directly relevant projects or experience found."
                    icon={Briefcase}
                    iconClass="text-indigo-400"
                  />
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <ListSection
                    title="Strengths for This Role"
                    items={analysis.strengths}
                    emptyText="No specific strengths highlighted."
                    icon={CheckCircle2}
                    iconClass="text-emerald-400"
                  />
                  <ListSection
                    title="Weaknesses & Missing Qualifications"
                    items={[
                      ...(analysis.weaknesses || []),
                      ...(analysis.missing_qualifications_or_experience || []),
                    ]}
                    emptyText="No major weaknesses flagged."
                    icon={XCircle}
                    iconClass="text-rose-400"
                  />
                </div>

                <ListSection
                  title="Recommendations to Improve Job Suitability"
                  items={analysis.recommendations}
                  emptyText="No recommendations generated."
                  icon={Lightbulb}
                  iconClass="text-indigo-400"
                />
              </div>
            )}
          </div>
        </div>
      </main>

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteMatch)}
        title="Delete Job Match?"
        message={`Are you sure you want to delete the match record for "${pendingDeleteMatch?.job_title || ''}"?`}
        confirmLabel="Delete Match"
        isProcessing={Boolean(deletingMatchId)}
        onConfirm={confirmDeleteHistory}
        onCancel={() => setPendingDeleteMatch(null)}
      />
    </div>
  )
}
