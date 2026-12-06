import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  Columns3,
  ExternalLink,
  LayoutList,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import {
  deleteApplication,
  fetchApplications,
  fetchResumeHistory,
  getApiErrorMessage,
  updateApplication,
} from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { ApplicationFormModal } from '../components/jobs/ApplicationFormModal'
import {
  APPLICATION_STATUS_LIST,
  formatShortDate,
  getDeadlineBadge,
  getPriorityMeta,
  getStatusMeta,
  isSafeHttpUrl,
} from '../components/jobs/applicationConstants'
import {
  AlertBanner,
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
} from '../components/ui/PagePrimitives'

export function ApplicationTracker() {
  const [applications, setApplications] = useState([])
  const [resumes, setResumes] = useState([])
  const [viewMode, setViewMode] = useState('board')

  const [statusFilter, setStatusFilter] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [upcomingOnly, setUpcomingOnly] = useState(false)
  const [sortBy, setSortBy] = useState('updated_at')
  const [sortOrder, setSortOrder] = useState('desc')

  const [isLoading, setIsLoading] = useState(true)
  const [updatingIds, setUpdatingIds] = useState({})
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [pendingDeleteApp, setPendingDeleteApp] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let active = true
    fetchApplications({
      status: statusFilter || undefined,
      q: appliedSearch || undefined,
      upcomingDays: upcomingOnly ? 7 : undefined,
      sortBy,
      sortOrder,
    })
      .then((items) => {
        if (!active) return
        setApplications(items)
        setErrorMessage('')
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load job applications.')
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [statusFilter, appliedSearch, upcomingOnly, sortBy, sortOrder])

  useEffect(() => {
    fetchResumeHistory()
      .then((items) => setResumes(items || []))
      .catch(() => {})
  }, [])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setAppliedSearch(searchInput.trim())
  }

  const handleStatusChange = async (appId, newStatus) => {
    if (updatingIds[appId]) return
    setErrorMessage('')
    setSuccessMessage('')
    setUpdatingIds((prev) => ({ ...prev, [appId]: true }))
    try {
      const updated = await updateApplication(appId, { status: newStatus })
      setApplications((prev) =>
        prev.map((item) => (item.id === appId ? updated : item))
      )
      setSuccessMessage(
        `Updated "${updated.job_title}" status to ${getStatusMeta(updated.status).label}.`
      )
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not update application status.')
      )
    } finally {
      setUpdatingIds((prev) => ({ ...prev, [appId]: false }))
    }
  }

  const handleConfirmDelete = async () => {
    if (!pendingDeleteApp || isDeleting) return
    const targetId = pendingDeleteApp.id
    setIsDeleting(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await deleteApplication(targetId)
      setApplications((prev) => prev.filter((item) => item.id !== targetId))
      setSuccessMessage(
        `Deleted application "${pendingDeleteApp.job_title}".`
      )
      setPendingDeleteApp(null)
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to delete job application.')
      )
    } finally {
      setIsDeleting(false)
    }
  }

  const visibleColumns = statusFilter
    ? APPLICATION_STATUS_LIST.filter((col) => col.value === statusFilter)
    : APPLICATION_STATUS_LIST

  return (
    <WorkspaceShell subtitle="Application Tracker">
      <PageHeader
        eyebrow="Pipeline & Deadlines"
        title="Application Tracker"
        description="Track saved roles, active applications, deadlines, follow-up reminders, and preparation progress across every stage."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xs">
              <button
                type="button"
                data-testid="tracker-view-board"
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'board'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span>Board</span>
              </button>
              <button
                type="button"
                data-testid="tracker-view-list"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'list'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="tracker-add-button"
              onClick={() => setIsAddOpen(true)}
              className="cp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Application</span>
            </button>
          </div>
        }
      />

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      {/* Search, Filter Chips & Sorting */}
      <Card className="mb-6" padding="p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                aria-label="Search applications by title or company"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title or company..."
                className="cp-input py-2 pr-3 pl-10 text-xs"
              />
            </div>
            <button type="submit" className="cp-btn-secondary px-4 py-2 text-xs">
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setUpcomingOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                upcomingOnly
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Deadlines ≤ 7d</span>
            </button>

            <select
              aria-label="Sort applications by"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [field, ord] = e.target.value.split(':')
                setSortBy(field)
                setSortOrder(ord)
              }}
              className="cp-input w-auto px-3 py-2 text-xs"
            >
              <option value="updated_at:desc">Recently Updated</option>
              <option value="created_at:desc">Newest Added</option>
              <option value="deadline_at:asc">Soonest Deadline</option>
              <option value="created_at:asc">Oldest First</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            onClick={() => setStatusFilter('')}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              statusFilter === ''
                ? 'border-indigo-500 bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            All Stages
          </button>
          {APPLICATION_STATUS_LIST.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setStatusFilter(s.value)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                statusFilter === s.value
                  ? 'border-indigo-500 bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </Card>

      {isLoading ? (
        <LoadingState message="Loading your applications..." />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={Columns3}
          title="No job applications match your filters"
          description="Save listings from Job Discovery or add an application manually to start tracking deadlines and interview preparation."
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="cp-btn-primary px-4 py-2 text-xs"
              >
                Add First Application
              </button>
              <Link
                to="/jobs/discover"
                className="cp-btn-secondary px-4 py-2 text-xs"
              >
                Explore Job Discovery
              </Link>
            </div>
          }
        />
      ) : viewMode === 'board' ? (
        <div className="overflow-x-auto pb-3">
          <div className="flex min-w-max gap-4">
            {visibleColumns.map((col) => {
              const colItems = applications.filter((a) => a.status === col.value)
              return (
                <div
                  key={col.value}
                  data-testid={`kanban-col-${col.value}`}
                  className="cp-card flex w-72 shrink-0 flex-col p-4"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${col.badgeClass}`}
                    >
                      {col.label}
                    </span>
                    <span className="text-xs font-bold text-[var(--text-muted)]">
                      {colItems.length}
                    </span>
                  </div>

                  {colItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                      No items in {col.label}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {colItems.map((app) => {
                        const priorityMeta = getPriorityMeta(app.priority)
                        const deadlineBadge = getDeadlineBadge(app)
                        return (
                          <div
                            key={app.id}
                            className="cp-card-subtle space-y-2.5 p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/applications/${app.id}`}
                                className="text-sm font-bold leading-snug text-[var(--text-primary)] hover:text-[var(--accent-text)] hover:underline"
                              >
                                {app.job_title}
                              </Link>
                              <button
                                type="button"
                                aria-label={`Delete ${app.job_title}`}
                                onClick={() => setPendingDeleteApp(app)}
                                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <p className="text-xs font-medium text-[var(--text-secondary)]">
                              {app.company_name}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priorityMeta.badgeClass}`}
                              >
                                {priorityMeta.label} Priority
                              </span>
                              {deadlineBadge && (
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${deadlineBadge.classes}`}
                                >
                                  {deadlineBadge.label}
                                </span>
                              )}
                            </div>

                            <div className="border-t border-[var(--border-subtle)] pt-2">
                              <label
                                htmlFor={`board-status-${app.id}`}
                                className="sr-only"
                              >
                                Update status for {app.job_title}
                              </label>
                              <select
                                id={`board-status-${app.id}`}
                                value={app.status}
                                disabled={Boolean(updatingIds[app.id])}
                                onChange={(e) =>
                                  handleStatusChange(app.id, e.target.value)
                                }
                                className="cp-input px-2.5 py-1.5 text-xs"
                              >
                                {APPLICATION_STATUS_LIST.map((s) => (
                                  <option key={s.value} value={s.value}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                              <span>Updated {formatShortDate(app.updated_at)}</span>
                              <Link
                                to={`/applications/${app.id}`}
                                className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-text)] hover:underline"
                              >
                                <span>Details</span>
                                <ArrowRight className="h-3 w-3" />
                              </Link>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Mobile-friendly cards below md, clean table at md+ */}
          <div className="space-y-3 md:hidden">
            {applications.map((app) => {
              const statusMeta = getStatusMeta(app.status)
              const priorityMeta = getPriorityMeta(app.priority)
              const deadlineBadge = getDeadlineBadge(app)
              return (
                <Card key={app.id} padding="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/applications/${app.id}`}
                        className="text-sm font-bold text-[var(--text-primary)] hover:underline"
                      >
                        {app.job_title}
                      </Link>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {app.company_name}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${app.job_title}`}
                      onClick={() => setPendingDeleteApp(app)}
                      className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priorityMeta.badgeClass}`}
                    >
                      {priorityMeta.label}
                    </span>
                    {deadlineBadge && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${deadlineBadge.classes}`}
                      >
                        {deadlineBadge.label}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <select
                      aria-label={`Status for ${app.job_title}`}
                      value={app.status}
                      disabled={Boolean(updatingIds[app.id])}
                      onChange={(e) => handleStatusChange(app.id, e.target.value)}
                      className="cp-input w-36 px-2.5 py-1.5 text-xs"
                    >
                      {APPLICATION_STATUS_LIST.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <Link
                      to={`/applications/${app.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      <span>Open Details</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </Card>
              )
            })}
          </div>

          <Card className="hidden overflow-hidden md:block" padding="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Role &amp; Company</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3">Updated</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {applications.map((app) => {
                    const priorityMeta = getPriorityMeta(app.priority)
                    const deadlineBadge = getDeadlineBadge(app)
                    return (
                      <tr
                        key={app.id}
                        className="transition hover:bg-[var(--bg-hover)]"
                      >
                        <td className="px-4 py-3.5">
                          <Link
                            to={`/applications/${app.id}`}
                            className="font-bold text-[var(--text-primary)] hover:text-[var(--accent-text)] hover:underline"
                          >
                            {app.job_title}
                          </Link>
                          <p className="mt-0.5 text-[var(--text-muted)]">
                            {app.company_name}
                            {app.location ? ` • ${app.location}` : ''}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Table status for ${app.job_title}`}
                            value={app.status}
                            disabled={Boolean(updatingIds[app.id])}
                            onChange={(e) =>
                              handleStatusChange(app.id, e.target.value)
                            }
                            className="cp-input w-36 px-2.5 py-1.5 text-xs"
                          >
                            {APPLICATION_STATUS_LIST.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${priorityMeta.badgeClass}`}
                          >
                            {priorityMeta.label}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          {deadlineBadge ? (
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${deadlineBadge.classes}`}
                            >
                              {deadlineBadge.label}
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-[var(--text-muted)]">
                          {formatShortDate(app.updated_at)}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {isSafeHttpUrl(app.job_url) && (
                              <a
                                href={app.job_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open external link for ${app.job_title}`}
                                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-text)]"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            )}
                            <Link
                              to={`/applications/${app.id}`}
                              className="cp-btn-secondary px-3 py-1.5 text-xs"
                            >
                              Details
                            </Link>
                            <button
                              type="button"
                              aria-label={`Delete ${app.job_title}`}
                              onClick={() => setPendingDeleteApp(app)}
                              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <ApplicationFormModal
        isOpen={isAddOpen}
        title="Add Job Application"
        subtitle="Track an external opportunity manually with deadlines, follow-up dates, and private notes."
        resumes={resumes}
        onClose={() => setIsAddOpen(false)}
        onCreated={(created) => {
          setIsAddOpen(false)
          setApplications((prev) => [created, ...prev])
          setSuccessMessage(
            `Added "${created.job_title}" at ${created.company_name}.`
          )
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteApp)}
        title="Delete Job Application"
        message={
          pendingDeleteApp
            ? `Remove "${pendingDeleteApp.job_title}" at ${pendingDeleteApp.company_name} and all its activity history? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Application"
        isProcessing={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setPendingDeleteApp(null)
        }}
      />
    </WorkspaceShell>
  )
}
