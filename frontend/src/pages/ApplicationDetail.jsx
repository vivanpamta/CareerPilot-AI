import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Loader2,
  MessageSquare,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  deleteApplication,
  fetchApplicationDetail,
  fetchInterviewDetail,
  fetchJobMatch,
  fetchResumeHistory,
  getApiErrorMessage,
  matchJob,
  updateApplication,
} from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { WorkspaceShell } from '../components/WorkspaceShell'
import {
  APPLICATION_PRIORITY_LIST,
  APPLICATION_STATUS_LIST,
  WORK_MODE_OPTIONS,
  dateInputToIso,
  formatEventTitle,
  formatShortDate,
  getDeadlineBadge,
  getPriorityMeta,
  getStatusMeta,
  isSafeHttpUrl,
  toDateInputValue,
} from '../components/jobs/applicationConstants'
import {
  AlertBanner,
  Card,
  LoadingState,
} from '../components/ui/PagePrimitives'
import { getScoreTone } from '../components/ui/themeTones'

export function ApplicationDetail() {
  const { applicationId } = useParams()
  const navigate = useNavigate()

  const [application, setApplication] = useState(null)
  const [resumes, setResumes] = useState([])
  const [linkedMatch, setLinkedMatch] = useState(null)
  const [linkedInterview, setLinkedInterview] = useState(null)

  const [jobTitle, setJobTitle] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [status, setStatus] = useState('saved')
  const [priority, setPriority] = useState('medium')
  const [location, setLocation] = useState('')
  const [workMode, setWorkMode] = useState('')
  const [salaryRange, setSalaryRange] = useState('')
  const [jobUrl, setJobUrl] = useState('')
  const [deadlineDate, setDeadlineDate] = useState('')
  const [appliedDate, setAppliedDate] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')
  const [resumeAnalysisId, setResumeAnalysisId] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [notes, setNotes] = useState('')

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isRunningMatch, setIsRunningMatch] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const syncFormState = (app) => {
    setApplication(app)
    setJobTitle(app.job_title || '')
    setCompanyName(app.company_name || '')
    setStatus(app.status || 'saved')
    setPriority(app.priority || 'medium')
    setLocation(app.location || '')
    setWorkMode(app.work_mode || '')
    setSalaryRange(app.salary_range || '')
    setJobUrl(app.job_url || '')
    setDeadlineDate(toDateInputValue(app.deadline_at))
    setAppliedDate(toDateInputValue(app.applied_at))
    setFollowUpDate(toDateInputValue(app.follow_up_at))
    setResumeAnalysisId(
      app.resume_analysis_id ? String(app.resume_analysis_id) : ''
    )
    setJobDescription(app.job_description || '')
    setNotes(app.notes || '')
  }

  const loadLinkedArtifacts = useCallback(async (app) => {
    if (app.job_match_id) {
      fetchJobMatch(app.job_match_id)
        .then((m) => setLinkedMatch(m))
        .catch(() => setLinkedMatch(null))
    } else {
      setLinkedMatch(null)
    }
    if (app.mock_interview_id) {
      fetchInterviewDetail(app.mock_interview_id)
        .then((iv) => setLinkedInterview(iv))
        .catch(() => setLinkedInterview(null))
    } else {
      setLinkedInterview(null)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      fetchApplicationDetail(applicationId),
      fetchResumeHistory().catch(() => []),
    ])
      .then(([detail, resumeItems]) => {
        if (!active) return
        setResumes(resumeItems || [])
        syncFormState(detail)
        loadLinkedArtifacts(detail)
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Could not load job application details.')
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [applicationId, loadLinkedArtifacts])

  const handleSaveChanges = async (e) => {
    e.preventDefault()
    if (isSaving) return
    setErrorMessage('')
    setSuccessMessage('')

    const cleanTitle = jobTitle.trim()
    const cleanCompany = companyName.trim()
    const cleanUrl = jobUrl.trim()

    if (cleanTitle.length < 2) {
      setErrorMessage('Job title must be at least 2 characters.')
      return
    }
    if (!cleanCompany) {
      setErrorMessage('Company name is required.')
      return
    }
    if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
      setErrorMessage('Job URL must be a valid http:// or https:// address.')
      return
    }
    if (appliedDate && followUpDate && followUpDate < appliedDate) {
      setErrorMessage('Follow-up date cannot be earlier than the applied date.')
      return
    }

    setIsSaving(true)
    try {
      const updated = await updateApplication(applicationId, {
        job_title: cleanTitle,
        company_name: cleanCompany,
        status,
        priority,
        location: location.trim() || null,
        work_mode: workMode || null,
        salary_range: salaryRange.trim() || null,
        job_url: cleanUrl || null,
        deadline_at: dateInputToIso(deadlineDate),
        applied_at: dateInputToIso(appliedDate),
        follow_up_at: dateInputToIso(followUpDate),
        resume_analysis_id: resumeAnalysisId ? Number(resumeAnalysisId) : null,
        job_description: jobDescription.trim() || null,
        notes: notes.trim() || null,
      })
      syncFormState(updated)
      setSuccessMessage('Application changes saved cleanly.')
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to save application changes.')
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleRunJobMatch = async () => {
    if (isRunningMatch) return
    setErrorMessage('')
    setSuccessMessage('')

    const targetResumeId = resumeAnalysisId
      ? Number(resumeAnalysisId)
      : resumes[0]?.id
    if (!targetResumeId) {
      setErrorMessage(
        'Please upload and analyze a resume first before running AI Job Match.'
      )
      return
    }
    const cleanDesc = jobDescription.trim()
    if (cleanDesc.length < 30) {
      setErrorMessage(
        'Please enter at least 30 characters in Job Description to run AI Job Match.'
      )
      return
    }

    setIsRunningMatch(true)
    try {
      const matchResult = await matchJob({
        resumeAnalysisId: targetResumeId,
        jobTitle: jobTitle.trim() || application.job_title,
        companyName: companyName.trim() || application.company_name,
        jobDescription: cleanDesc,
      })
      const updated = await updateApplication(applicationId, {
        job_match_id: matchResult.id,
        resume_analysis_id: targetResumeId,
      })
      syncFormState(updated)
      setLinkedMatch(matchResult)
      setSuccessMessage(
        `AI Job Match completed (${matchResult.overall_score}/100) and linked to this application.`
      )
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not run AI Job Match for this application.')
      )
    } finally {
      setIsRunningMatch(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (isDeleting) return
    setIsDeleting(true)
    setErrorMessage('')
    try {
      await deleteApplication(applicationId)
      navigate('/applications', { replace: true })
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to delete job application.')
      )
      setIsDeleting(false)
    }
  }

  const handleStartMockInterview = () => {
    if (!application) return
    navigate('/mock-interviews', {
      state: {
        prefillRole: jobTitle || application.job_title,
        prefillJobDescription: jobDescription || '',
        prefillResumeId: resumeAnalysisId || '',
        applicationId: application.id,
      },
    })
  }

  if (isLoading) {
    return (
      <WorkspaceShell subtitle="Application Details">
        <LoadingState message="Loading application details..." />
      </WorkspaceShell>
    )
  }

  if (!application) {
    return (
      <WorkspaceShell subtitle="Application Details">
        <AlertBanner type="error" message={errorMessage} />
        <Link
          to="/applications"
          className="cp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Application Tracker</span>
        </Link>
      </WorkspaceShell>
    )
  }

  const statusMeta = getStatusMeta(application.status)
  const priorityMeta = getPriorityMeta(application.priority)
  const deadlineBadge = getDeadlineBadge(application)
  const safeExternalUrl = isSafeHttpUrl(application.job_url)
    ? application.job_url
    : null
  const linkedResume = resumes.find(
    (r) => r.id === Number(application.resume_analysis_id)
  )

  return (
    <WorkspaceShell subtitle="Application Details">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/applications"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Application Tracker</span>
        </Link>

        <button
          type="button"
          onClick={() => setConfirmDeleteOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete Application</span>
        </button>
      </div>

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      <Card className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${priorityMeta.badgeClass}`}
              >
                {priorityMeta.label} Priority
              </span>
              {deadlineBadge && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${deadlineBadge.classes}`}
                >
                  {deadlineBadge.label}
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold text-[var(--text-primary)]">
              {application.job_title}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {application.company_name}
              {application.location ? ` • ${application.location}` : ''}
              {application.work_mode ? ` (${application.work_mode})` : ''}
            </p>
          </div>

          {safeExternalUrl && (
            <a
              href={safeExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <span>Open Posting URL</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* CareerPilot Cross-Module Preparation Actions */}
        <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            data-testid="detail-run-job-match"
            onClick={handleRunJobMatch}
            disabled={isRunningMatch}
            className="cp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            {isRunningMatch ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Running AI Match...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Run Job Match</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="detail-open-job-matcher"
            onClick={() =>
              navigate('/job-matching', {
                state: {
                  prefillJobTitle: jobTitle,
                  prefillCompanyName: companyName,
                  prefillJobDescription: jobDescription,
                  prefillResumeId: resumeAnalysisId || '',
                  applicationId: application.id,
                },
              })
            }
            className="cp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Open in Job Matcher</span>
          </button>

          <button
            type="button"
            data-testid="detail-analyze-skill-gaps"
            onClick={() =>
              navigate('/skill-gap', {
                state: { prefillRole: jobTitle || application.job_title },
              })
            }
            className="cp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Analyze Skill Gaps</span>
          </button>

          <button
            type="button"
            data-testid="detail-start-mock-interview"
            onClick={handleStartMockInterview}
            className="cp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Start Mock Interview</span>
          </button>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Editable Application Form */}
        <div className="lg:col-span-7">
          <Card>
            <h2 className="mb-4 text-base font-bold text-[var(--text-primary)]">
              Edit Application Details
            </h2>
            <form onSubmit={handleSaveChanges} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="detail-job-title"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Job Title *
                  </label>
                  <input
                    id="detail-job-title"
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="detail-company"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Company *
                  </label>
                  <input
                    id="detail-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="detail-status"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Stage Status
                  </label>
                  <select
                    id="detail-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  >
                    {APPLICATION_STATUS_LIST.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="detail-priority"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Priority
                  </label>
                  <select
                    id="detail-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  >
                    {APPLICATION_PRIORITY_LIST.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="detail-location"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Location
                  </label>
                  <input
                    id="detail-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="detail-work-mode"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Work Mode
                  </label>
                  <select
                    id="detail-work-mode"
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  >
                    {WORK_MODE_OPTIONS.map((w) => (
                      <option key={w.value || 'none'} value={w.value}>
                        {w.value ? w.label : 'Unspecified'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="detail-salary"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Salary / Stipend
                  </label>
                  <input
                    id="detail-salary"
                    type="text"
                    value={salaryRange}
                    onChange={(e) => setSalaryRange(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="detail-url"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Job URL
                  </label>
                  <input
                    id="detail-url"
                    type="url"
                    value={jobUrl}
                    onChange={(e) => setJobUrl(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="detail-resume"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Linked Resume Version
                  </label>
                  <select
                    id="detail-resume"
                    value={resumeAnalysisId}
                    onChange={(e) => setResumeAnalysisId(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  >
                    <option value="">No linked resume</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.original_filename} ({r.overall_score}/100)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="detail-deadline"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Deadline
                  </label>
                  <input
                    id="detail-deadline"
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="detail-applied"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Applied Date
                  </label>
                  <input
                    id="detail-applied"
                    type="date"
                    value={appliedDate}
                    onChange={(e) => setAppliedDate(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="detail-follow-up"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Follow-Up Date
                  </label>
                  <input
                    id="detail-follow-up"
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="cp-input px-3 py-2.5"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="detail-description"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Job Description
                </label>
                <textarea
                  id="detail-description"
                  rows={4}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  className="cp-input px-3 py-2.5"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-notes"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Private Notes
                </label>
                <textarea
                  id="detail-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="cp-input px-3 py-2.5"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="cp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </form>
          </Card>
        </div>

        {/* Linked Records & Activity Timeline */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <h2 className="mb-4 text-base font-bold text-[var(--text-primary)]">
              Linked Preparation Records
            </h2>
            <div className="space-y-3 text-xs">
              <div className="cp-card-subtle flex items-center justify-between gap-2 p-3">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-indigo-500" />
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      Resume Version
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {linkedResume
                        ? `${linkedResume.original_filename} (${linkedResume.overall_score}/100)`
                        : application.resume_analysis_id
                          ? `Resume #${application.resume_analysis_id}`
                          : 'None linked'}
                    </p>
                  </div>
                </div>
                <Link
                  to="/resume-analysis"
                  className="font-semibold text-[var(--accent-text)] hover:underline"
                >
                  Resumes →
                </Link>
              </div>

              <div className="cp-card-subtle flex items-center justify-between gap-2 p-3">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-indigo-500" />
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      AI Job Match
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {linkedMatch
                        ? `${linkedMatch.job_title} • ${linkedMatch.overall_score}/100`
                        : application.job_match_id
                          ? `Match #${application.job_match_id}`
                          : 'Not linked yet'}
                    </p>
                  </div>
                </div>
                {linkedMatch && (
                  <span
                    className={`rounded-full border px-2 py-0.5 font-bold ${
                      getScoreTone(linkedMatch.overall_score).badge
                    }`}
                  >
                    {linkedMatch.overall_score}/100
                  </span>
                )}
              </div>

              <div className="cp-card-subtle flex items-center justify-between gap-2 p-3">
                <div className="flex items-center gap-2.5">
                  <MessageSquare className="h-4 w-4 text-indigo-500" />
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      Mock Interview
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {linkedInterview
                        ? `${linkedInterview.role} (${linkedInterview.status})`
                        : application.mock_interview_id
                          ? `Interview #${application.mock_interview_id}`
                          : 'Not linked yet'}
                    </p>
                  </div>
                </div>
                {linkedInterview ? (
                  <Link
                    to={
                      linkedInterview.status === 'in_progress'
                        ? `/mock-interviews/${linkedInterview.id}/live`
                        : `/mock-interviews/${linkedInterview.id}/report`
                    }
                    className="font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    Open →
                  </Link>
                ) : (
                  <button
                    type="button"
                    data-testid="linked-start-mock-interview"
                    onClick={handleStartMockInterview}
                    className="font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    Start →
                  </button>
                )}
              </div>
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Activity Timeline
              </h2>
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {application.events?.length || 0} event(s)
              </span>
            </div>

            {!application.events || application.events.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No activity recorded yet.
              </p>
            ) : (
              <ol className="space-y-3">
                {application.events.map((ev) => (
                  <li
                    key={ev.id}
                    className="cp-card-subtle flex items-start gap-3 p-3 text-xs"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {formatEventTitle(ev)}
                      </p>
                      {ev.note && (
                        <p className="mt-0.5 leading-relaxed text-[var(--text-secondary)]">
                          {ev.note}
                        </p>
                      )}
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" />
                        {formatShortDate(ev.created_at)}{' '}
                        {new Date(ev.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        title="Delete Job Application"
        message={`Delete "${application.job_title}" at ${application.company_name} and its event history?`}
        confirmLabel="Delete Application"
        isProcessing={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setConfirmDeleteOpen(false)
        }}
      />
    </WorkspaceShell>
  )
}
