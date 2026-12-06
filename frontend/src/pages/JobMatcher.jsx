import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Bookmark,
  BookmarkCheck,
  Briefcase,
  CheckCircle2,
  FileText,
  History,
  Info,
  Lightbulb,
  Link2,
  Loader2,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
import {
  createApplication,
  deleteJobMatch,
  fetchJobMatch,
  fetchJobMatchHistory,
  fetchResumeHistory,
  getApiErrorMessage,
  matchJob,
  updateApplication,
} from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { ScoreRing } from '../components/ui/DataVisuals'
import {
  AlertBanner,
  Card,
  EmptyState,
  MetricBar,
  PageHeader,
} from '../components/ui/PagePrimitives'
import { getScoreTone } from '../components/ui/themeTones'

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

function SkillPillGroup({ title, items, emptyText, toneClass }) {
  return (
    <Card padding="p-5">
      <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
        {title}
      </h3>
      {items && items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((skill, idx) => (
            <span
              key={`${title}-${idx}`}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${toneClass}`}
            >
              {skill}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">{emptyText}</p>
      )}
    </Card>
  )
}

function ListSection({ title, items, emptyText, icon: Icon, iconClass }) {
  return (
    <Card padding="p-5">
      <div className="mb-3 flex items-center gap-2">
        <Icon className={`h-4 w-4 ${iconClass}`} />
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          {title}
        </h3>
      </div>
      {items && items.length > 0 ? (
        <ul className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {items.map((item, idx) => (
            <li key={`${title}-${idx}`} className="flex items-start gap-2.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">{emptyText}</p>
      )}
    </Card>
  )
}

export function JobMatcher() {
  const location = useLocation()
  const navState = location.state || null

  const [resumes, setResumes] = useState([])
  const [history, setHistory] = useState([])
  const [activeMatch, setActiveMatch] = useState(null)

  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [targetApplicationId, setTargetApplicationId] = useState(null)
  const [savedAppRecord, setSavedAppRecord] = useState(null)
  const [isSavingTracker, setIsSavingTracker] = useState(false)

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
        if (
          navState?.prefillResumeId &&
          resumeItems.some((r) => String(r.id) === String(navState.prefillResumeId))
        ) {
          setSelectedResumeId(String(navState.prefillResumeId))
        } else if (resumeItems.length > 0) {
          setSelectedResumeId(String(resumeItems[0].id))
        }

        if (navState?.prefillJobTitle) {
          setJobTitle(String(navState.prefillJobTitle))
        }
        if (navState?.prefillCompanyName) {
          setCompanyName(String(navState.prefillCompanyName))
        }
        if (navState?.prefillJobDescription) {
          setJobDescription(String(navState.prefillJobDescription))
        }
        if (navState?.applicationId) {
          setTargetApplicationId(navState.applicationId)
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
  }, [navState])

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
      setSavedAppRecord(null)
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
      setSavedAppRecord(null)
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

  const handleSaveOrLinkApplication = async () => {
    if (!activeMatch || isSavingTracker) return
    setErrorMessage('')
    setSuccessMessage('')
    setIsSavingTracker(true)
    try {
      if (targetApplicationId) {
        const updated = await updateApplication(targetApplicationId, {
          job_match_id: activeMatch.id,
          resume_analysis_id: activeMatch.resume_analysis_id || null,
        })
        setSavedAppRecord(updated)
        setSuccessMessage(
          `Linked AI Job Match (${activeMatch.overall_score}/100) to application "${updated.job_title}".`
        )
      } else {
        const created = await createApplication({
          job_title: activeMatch.job_title,
          company_name: activeMatch.company_name || 'Target Employer',
          job_description: activeMatch.job_description,
          resume_analysis_id: activeMatch.resume_analysis_id || null,
          job_match_id: activeMatch.id,
          source: 'job_match',
          status: 'saved',
          priority: 'medium',
        })
        setSavedAppRecord(created)
        setSuccessMessage(
          `Saved "${created.job_title}" with AI Job Match to your Application Tracker.`
        )
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not save or link application.')
      )
    } finally {
      setIsSavingTracker(false)
    }
  }

  const analysis = activeMatch?.analysis
  const overallTone = activeMatch
    ? getScoreTone(activeMatch.overall_score, {
        high: 'Strong Alignment',
        medium: 'Moderate Alignment',
        low: 'Low Alignment',
      })
    : null

  return (
    <WorkspaceShell subtitle="AI Job Matching">
      <PageHeader
        eyebrow="Compatibility Engine"
        title="AI Job Matching"
        description="Compare your analyzed resume against any job description with a transparent weighted rubric and detailed skill evidence."
      />

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <Card padding="p-5">
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Match Against a Job
            </h2>

            {isLoadingInit ? (
              <div className="flex items-center gap-2 py-4 text-sm text-[var(--text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                <span>Loading your resumes...</span>
              </div>
            ) : resumes.length === 0 ? (
              <div className="cp-card-subtle p-4 text-sm text-[var(--text-secondary)]">
                <p>
                  You need at least one analyzed resume before running a job
                  match.
                </p>
                <Link
                  to="/resume-analysis"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Upload &amp; Analyze a Resume</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="job-resume-select"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Select Analyzed Resume
                  </label>
                  <select
                    id="job-resume-select"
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
                  <label
                    htmlFor="job-title-input"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Job Title *
                  </label>
                  <input
                    id="job-title-input"
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Junior Backend Developer"
                    className="cp-input px-3 py-2.5"
                  />
                </div>

                <div>
                  <label
                    htmlFor="job-company-input"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Company Name (Optional)
                  </label>
                  <input
                    id="job-company-input"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. CloudStack Labs"
                    className="cp-input px-3 py-2.5"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="job-description-input"
                      className="text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Job Description *
                    </label>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {jobDescription.trim().length} chars
                    </span>
                  </div>
                  <textarea
                    id="job-description-input"
                    rows={6}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste complete job responsibilities, technical requirements, and qualifications..."
                    className="cp-input px-3 py-2.5 leading-relaxed"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="cp-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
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
          </Card>

          <Card padding="p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Match History
              </h2>
            </div>

            {history.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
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
                            ? 'border-indigo-500 bg-[var(--accent-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {item.job_title}
                          </p>
                          <p className="truncate text-xs text-[var(--text-muted)]">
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
                            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                          ) : (
                            <button
                              type="button"
                              aria-label={`Delete match ${item.job_title}`}
                              disabled={deletingMatchId === item.id}
                              onClick={(e) => requestDeleteHistory(e, item)}
                              className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-50"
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
          </Card>
        </div>

        <div className="lg:col-span-8">
          {!activeMatch || !analysis ? (
            <EmptyState
              icon={Briefcase}
              title="No Job Match Selected"
              description="Select an analyzed resume and paste a job description on the left to compute your weighted rubric compatibility report."
            />
          ) : (
            <div className="space-y-6">
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                        Resume: {activeMatch.resume_filename}
                      </span>
                      <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                        {activeMatch.model_used}
                      </span>
                    </div>
                    <h2 className="mt-3 break-words text-xl font-bold text-[var(--text-primary)]">
                      {activeMatch.job_title}
                      {activeMatch.company_name
                        ? ` — ${activeMatch.company_name}`
                        : ''}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Evaluated on{' '}
                      {new Date(activeMatch.created_at).toLocaleString()}
                    </p>

                    <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                      <div
                        className={`h-full rounded-full ${overallTone.bar}`}
                        style={{ width: `${activeMatch.overall_score}%` }}
                      />
                    </div>
                  </div>

                  <div className="cp-card-subtle flex shrink-0 items-center justify-center px-5 py-3">
                    <ScoreRing
                      score={activeMatch.overall_score}
                      label={overallTone.label}
                      toneLabels={{
                        high: 'Strong Alignment',
                        medium: 'Moderate Alignment',
                        low: 'Low Alignment',
                      }}
                      size={104}
                      strokeWidth={9}
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {savedAppRecord ? (
                      <Link
                        to={`/applications/${savedAppRecord.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                      >
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        <span>View Linked Application</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        data-testid="jobmatcher-save-tracker-btn"
                        onClick={handleSaveOrLinkApplication}
                        disabled={isSavingTracker}
                        className="cp-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                      >
                        {isSavingTracker ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : targetApplicationId ? (
                          <Link2 className="h-3.5 w-3.5 text-indigo-500" />
                        ) : (
                          <Bookmark className="h-3.5 w-3.5 text-indigo-500" />
                        )}
                        <span>
                          {targetApplicationId
                            ? `Link Match to Application #${targetApplicationId}`
                            : 'Save to Application Tracker'}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-start gap-2 text-xs text-[var(--text-muted)]">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{analysis.disclaimer}</span>
                  </div>
                </div>
              </Card>

              <Card>
                <h3 className="mb-4 text-base font-bold text-[var(--text-primary)]">
                  Weighted Rubric Breakdown &amp; Deduction Notes
                </h3>
                <div className="space-y-3.5">
                  {RUBRIC_CRITERIA.map(({ key, label, weight }) => {
                    const score = activeMatch.component_scores?.[key] ?? 0
                    const deduction = analysis.component_deductions?.[key] || ''
                    return (
                      <MetricBar
                        key={key}
                        label={label}
                        sublabel={`(${weight}% weight)`}
                        score={score}
                        helperText={deduction}
                      />
                    )
                  })}
                </div>
              </Card>

              <div className="grid gap-5 md:grid-cols-2">
                <SkillPillGroup
                  title="Matching Technical Skills"
                  items={analysis.matching_technical_skills}
                  emptyText="No direct technical skill matches identified."
                  toneClass="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                />
                <SkillPillGroup
                  title="Missing Technical Skills"
                  items={analysis.missing_technical_skills}
                  emptyText="No missing technical skills flagged."
                  toneClass="border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                />
              </div>

              <Card padding="p-5">
                <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
                  Partially Matching Skills
                </h3>
                {analysis.partially_matching_skills?.length > 0 ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {analysis.partially_matching_skills.map((item, idx) => (
                      <div
                        key={`partial-${idx}`}
                        className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs"
                      >
                        <p className="font-bold text-amber-700 dark:text-amber-300">
                          {item.skill}
                        </p>
                        <p className="mt-1 text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">
                            Evidence:
                          </strong>{' '}
                          {item.resume_evidence}
                        </p>
                        <p className="mt-1 text-[var(--text-muted)]">
                          <strong className="text-[var(--text-secondary)]">
                            Gap:
                          </strong>{' '}
                          {item.gap_note}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No partially matching skills identified.
                  </p>
                )}
              </Card>

              <div className="grid gap-5 md:grid-cols-2">
                <ListSection
                  title="Matching Qualifications"
                  items={analysis.matching_qualifications}
                  emptyText="No matching qualifications listed."
                  icon={CheckCircle2}
                  iconClass="text-emerald-600 dark:text-emerald-400"
                />
                <ListSection
                  title="Relevant Projects & Experience"
                  items={analysis.relevant_projects_and_experience}
                  emptyText="No directly relevant projects or experience found."
                  icon={Briefcase}
                  iconClass="text-indigo-600 dark:text-indigo-400"
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <ListSection
                  title="Strengths for This Role"
                  items={analysis.strengths}
                  emptyText="No specific strengths highlighted."
                  icon={CheckCircle2}
                  iconClass="text-emerald-600 dark:text-emerald-400"
                />
                <ListSection
                  title="Weaknesses & Missing Qualifications"
                  items={[
                    ...(analysis.weaknesses || []),
                    ...(analysis.missing_qualifications_or_experience || []),
                  ]}
                  emptyText="No major weaknesses flagged."
                  icon={XCircle}
                  iconClass="text-rose-600 dark:text-rose-400"
                />
              </div>

              <ListSection
                title="Recommendations to Improve Job Suitability"
                items={analysis.recommendations}
                emptyText="No recommendations generated."
                icon={Lightbulb}
                iconClass="text-indigo-600 dark:text-indigo-400"
              />
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteMatch)}
        title="Delete Job Match?"
        message={`Are you sure you want to delete the match record for "${pendingDeleteMatch?.job_title || ''}"?`}
        confirmLabel="Delete Match"
        isProcessing={Boolean(deletingMatchId)}
        onConfirm={confirmDeleteHistory}
        onCancel={() => setPendingDeleteMatch(null)}
      />
    </WorkspaceShell>
  )
}
