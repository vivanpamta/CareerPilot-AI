import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Loader2, X } from 'lucide-react'
import { createApplication, getApiErrorMessage } from '../../api/client'
import { AlertBanner } from '../ui/PagePrimitives'
import {
  APPLICATION_PRIORITY_LIST,
  APPLICATION_STATUS_LIST,
  WORK_MODE_OPTIONS,
  dateInputToIso,
  isSafeHttpUrl,
} from './applicationConstants'

export function ApplicationFormModal(props) {
  if (!props.isOpen) return null
  const modalKey = `${props.title || 'modal'}-${props.initialData?.discovered_job_id || 'new'}-${props.initialData?.job_match_id || 'nm'}-${props.initialData?.status || 'saved'}`
  return <ApplicationFormModalInner key={modalKey} {...props} />
}

function ApplicationFormModalInner({
  title = 'Add Job Application',
  subtitle = '',
  initialData = null,
  resumes = [],
  onClose,
  onCreated,
}) {
  const [jobTitle, setJobTitle] = useState(initialData?.job_title || '')
  const [companyName, setCompanyName] = useState(initialData?.company_name || '')
  const [jobUrl, setJobUrl] = useState(initialData?.job_url || '')
  const [location, setLocation] = useState(initialData?.location || '')
  const [workMode, setWorkMode] = useState(initialData?.work_mode || '')
  const [salaryRange, setSalaryRange] = useState(initialData?.salary_range || '')
  const [status, setStatus] = useState(initialData?.status || 'saved')
  const [priority, setPriority] = useState(initialData?.priority || 'medium')
  const [deadlineDate, setDeadlineDate] = useState('')
  const [appliedDate, setAppliedDate] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')
  const [resumeAnalysisId, setResumeAnalysisId] = useState(
    initialData?.resume_analysis_id
      ? String(initialData.resume_analysis_id)
      : resumes[0]?.id
        ? String(resumes[0].id)
        : ''
  )
  const [jobDescription, setJobDescription] = useState(
    initialData?.job_description || ''
  )
  const [notes, setNotes] = useState(initialData?.notes || '')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const submitLockRef = useRef(false)

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isSubmitting, onClose])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setErrorMessage('')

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

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      const payload = {
        job_title: cleanTitle,
        company_name: cleanCompany,
        location: location.trim() || null,
        work_mode: workMode || null,
        job_url: cleanUrl || null,
        job_description: jobDescription.trim() || null,
        salary_range: salaryRange.trim() || null,
        source: initialData?.source || 'manual',
        status,
        priority,
        deadline_at: dateInputToIso(deadlineDate),
        applied_at: dateInputToIso(appliedDate),
        follow_up_at: dateInputToIso(followUpDate),
        notes: notes.trim() || null,
        discovered_job_id: initialData?.discovered_job_id || null,
        resume_analysis_id: resumeAnalysisId ? Number(resumeAnalysisId) : null,
        job_match_id: initialData?.job_match_id || null,
      }
      const created = await createApplication(payload)
      onCreated(created)
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not save job application.')
      )
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!isSubmitting) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="cp-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2
              id="application-modal-title"
              className="text-lg font-bold text-[var(--text-primary)]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close application form"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <AlertBanner type="error" message={errorMessage} />

        {initialData?.isQuickApply && isSafeHttpUrl(jobUrl) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-500/25 bg-[var(--accent-soft)] p-3.5 text-xs text-[var(--text-secondary)]">
            <span>
              CareerPilot tracks your progress locally. Complete the actual
              submission on the employer&apos;s website.
            </span>
            <a
              href={jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[var(--accent-text)] hover:underline"
            >
              <span>Open Employer Link</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-job-title"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Job Title *
              </label>
              <input
                id="modal-job-title"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Software Engineer Intern"
                className="cp-input px-3 py-2.5"
              />
            </div>

            <div>
              <label
                htmlFor="modal-company-name"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Company *
              </label>
              <input
                id="modal-company-name"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Razorpay"
                className="cp-input px-3 py-2.5"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-app-status"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Status
              </label>
              <select
                id="modal-app-status"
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
                htmlFor="modal-app-priority"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Priority
              </label>
              <select
                id="modal-app-priority"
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
                htmlFor="modal-app-location"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Location
              </label>
              <input
                id="modal-app-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Bengaluru"
                className="cp-input px-3 py-2.5"
              />
            </div>

            <div>
              <label
                htmlFor="modal-work-mode"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Work Mode
              </label>
              <select
                id="modal-work-mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                className="cp-input px-3 py-2.5"
              >
                {WORK_MODE_OPTIONS.map((w) => (
                  <option key={w.value || 'unset'} value={w.value}>
                    {w.value ? w.label : 'Unspecified'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="modal-salary"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Salary / Stipend
              </label>
              <input
                id="modal-salary"
                type="text"
                value={salaryRange}
                onChange={(e) => setSalaryRange(e.target.value)}
                placeholder="Optional"
                className="cp-input px-3 py-2.5"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-job-url"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Job / Portal URL
              </label>
              <input
                id="modal-job-url"
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://..."
                className="cp-input px-3 py-2.5"
              />
            </div>

            <div>
              <label
                htmlFor="modal-resume-select"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Linked Resume
              </label>
              <select
                id="modal-resume-select"
                value={resumeAnalysisId}
                onChange={(e) => setResumeAnalysisId(e.target.value)}
                className="cp-input px-3 py-2.5"
              >
                <option value="">None selected</option>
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
                htmlFor="modal-deadline"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Application Deadline
              </label>
              <input
                id="modal-deadline"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="cp-input px-3 py-2.5"
              />
            </div>

            <div>
              <label
                htmlFor="modal-applied-date"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Applied Date
              </label>
              <input
                id="modal-applied-date"
                type="date"
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
                className="cp-input px-3 py-2.5"
              />
            </div>

            <div>
              <label
                htmlFor="modal-follow-up"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Follow-Up Reminder
              </label>
              <input
                id="modal-follow-up"
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="cp-input px-3 py-2.5"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="modal-job-desc"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Job Description
            </label>
            <textarea
              id="modal-job-desc"
              rows={3}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste job responsibilities or requirements (helps run AI Job Match & Mock Interviews later)..."
              className="cp-input px-3 py-2.5"
            />
          </div>

          <div>
            <label
              htmlFor="modal-notes"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Private Notes
            </label>
            <textarea
              id="modal-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Recruiter contacts, referrals, or next steps..."
              className="cp-input px-3 py-2.5"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="cp-btn-secondary px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cp-btn-primary inline-flex items-center gap-2 px-5 py-2 text-xs"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>
                  {initialData?.isQuickApply
                    ? 'Track as Applied'
                    : 'Save to Tracker'}
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
