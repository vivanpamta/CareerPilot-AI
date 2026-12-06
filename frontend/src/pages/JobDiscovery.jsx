import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import {
  createApplication,
  discoverJobs,
  fetchApplications,
  fetchDiscoveredJobDetail,
  fetchResumeHistory,
  getApiErrorMessage,
  syncDiscoveredJobs,
} from '../api/client'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { ApplicationFormModal } from '../components/jobs/ApplicationFormModal'
import {
  DISCOVERY_SOURCE_OPTIONS,
  EXPERIENCE_LEVEL_OPTIONS,
  JOB_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
  formatShortDate,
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

const PAGE_LIMIT = 10

export function JobDiscovery() {
  const navigate = useNavigate()

  const [q, setQ] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [workMode, setWorkMode] = useState('')
  const [jobType, setJobType] = useState('')
  const [experienceLevel, setExperienceLevel] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [offset, setOffset] = useState(0)

  const [discoveryData, setDiscoveryData] = useState({
    items: [],
    total: 0,
    limit: PAGE_LIMIT,
    offset: 0,
    has_more: false,
    cache_ttl_hours: 8,
    last_synced_at: null,
  })
  const [trackedByDiscoveredId, setTrackedByDiscoveredId] = useState({})
  const [resumes, setResumes] = useState([])

  const [isLoading, setIsLoading] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)
  const [savingJobIds, setSavingJobIds] = useState({})

  const [detailModalJob, setDetailModalJob] = useState(null)
  const [isLoadingDetail, setIsLoadingDetail] = useState(false)
  const [quickTrackInitial, setQuickTrackInitial] = useState(null)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [syncNotes, setSyncNotes] = useState([])

  const refreshListings = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const data = await discoverJobs({
        q: appliedSearch,
        location: locationFilter,
        workMode,
        jobType,
        experienceLevel,
        source: sourceFilter,
        limit: PAGE_LIMIT,
        offset,
      })
      setDiscoveryData(data)
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to load job discovery listings.')
      )
    } finally {
      setIsLoading(false)
    }
  }, [
    appliedSearch,
    locationFilter,
    workMode,
    jobType,
    experienceLevel,
    sourceFilter,
    offset,
  ])

  useEffect(() => {
    let active = true
    discoverJobs({
      q: appliedSearch,
      location: locationFilter,
      workMode,
      jobType,
      experienceLevel,
      source: sourceFilter,
      limit: PAGE_LIMIT,
      offset,
    })
      .then((data) => {
        if (!active) return
        setDiscoveryData(data)
        setErrorMessage('')
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load job discovery listings.')
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [
    appliedSearch,
    locationFilter,
    workMode,
    jobType,
    experienceLevel,
    sourceFilter,
    offset,
  ])

  useEffect(() => {
    let active = true
    Promise.allSettled([fetchApplications(), fetchResumeHistory()]).then(
      ([appsRes, resumesRes]) => {
        if (!active) return
        if (appsRes.status === 'fulfilled') {
          const lookup = {}
          for (const app of appsRes.value || []) {
            if (app.discovered_job_id) {
              lookup[app.discovered_job_id] = app
            }
          }
          setTrackedByDiscoveredId(lookup)
        }
        if (resumesRes.status === 'fulfilled') {
          setResumes(resumesRes.value || [])
        }
      }
    )
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!detailModalJob) return
    const onKey = (e) => {
      if (e.key === 'Escape') setDetailModalJob(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [detailModalJob])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setOffset(0)
    setAppliedSearch(q.trim())
  }

  const handleResetFilters = () => {
    setQ('')
    setAppliedSearch('')
    setLocationFilter('')
    setWorkMode('')
    setJobType('')
    setExperienceLevel('')
    setSourceFilter('')
    setOffset(0)
  }

  const handleSync = async () => {
    if (isSyncing) return
    setIsSyncing(true)
    setErrorMessage('')
    setSuccessMessage('')
    setSyncNotes([])
    try {
      const res = await syncDiscoveredJobs()
      setSyncNotes(res.providers || [])
      setOffset(0)
      await refreshListings()
      setSuccessMessage(
        `Sync completed (${res.total_active_listings} active cached listings available).`
      )
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not refresh discovery feeds.')
      )
    } finally {
      setIsSyncing(false)
    }
  }

  const getFullDescription = async (item) => {
    if (item.description) return item.description
    try {
      const detail = await fetchDiscoveredJobDetail(item.id)
      return detail.description || item.description_preview
    } catch {
      return item.description_preview
    }
  }

  const handleSaveJob = async (item) => {
    if (savingJobIds[item.id] || trackedByDiscoveredId[item.id]) return
    setErrorMessage('')
    setSuccessMessage('')
    setSavingJobIds((prev) => ({ ...prev, [item.id]: true }))
    try {
      const fullDescription = await getFullDescription(item)
      const created = await createApplication({
        discovered_job_id: item.id,
        job_title: item.title,
        company_name: item.company_name,
        location: item.location || null,
        work_mode: item.work_mode || null,
        job_url: isSafeHttpUrl(item.apply_url) ? item.apply_url : null,
        job_description: fullDescription || null,
        source: item.external_source,
        status: 'saved',
        resume_analysis_id: resumes[0]?.id || null,
      })
      setTrackedByDiscoveredId((prev) => ({ ...prev, [item.id]: created }))
      setSuccessMessage(`Saved "${item.title}" to your Application Tracker.`)
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not save job to tracker.')
      )
    } finally {
      setSavingJobIds((prev) => ({ ...prev, [item.id]: false }))
    }
  }

  const openQuickApplyModal = async (item) => {
    const fullDescription = await getFullDescription(item)
    setQuickTrackInitial({
      discovered_job_id: item.id,
      job_title: item.title,
      company_name: item.company_name,
      location: item.location || '',
      work_mode: item.work_mode || '',
      job_url: isSafeHttpUrl(item.apply_url) ? item.apply_url : '',
      job_description: fullDescription || '',
      salary_range: item.salary_text || '',
      source: item.external_source,
      status: 'applied',
      priority: 'medium',
      isQuickApply: true,
    })
  }

  const openDetailDrawer = async (item) => {
    setDetailModalJob({ ...item, description: item.description_preview })
    setIsLoadingDetail(true)
    try {
      const full = await fetchDiscoveredJobDetail(item.id)
      setDetailModalJob(full)
    } catch {
      // Fall back cleanly to preview if fetch fails
    } finally {
      setIsLoadingDetail(false)
    }
  }

  const launchJobMatch = async (item) => {
    const fullDescription = await getFullDescription(item)
    navigate('/job-matching', {
      state: {
        prefillJobTitle: item.title,
        prefillCompanyName: item.company_name,
        prefillJobDescription: fullDescription || '',
      },
    })
  }

  return (
    <WorkspaceShell subtitle="Job Discovery">
      <PageHeader
        eyebrow="Role Explorer & Feed Cache"
        title="Job Discovery"
        description="Browse verified official early-career portals and synced remote job listings with instant deterministic skill-overlap hints from your latest resume."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/applications"
              className="cp-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>Application Tracker</span>
            </Link>
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              className="cp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              {isSyncing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Syncing Feeds...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Refresh Feeds</span>
                </>
              )}
            </button>
          </div>
        }
      />

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      {syncNotes.length > 0 && (
        <Card className="mb-6" padding="p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Provider Sync Summary
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {syncNotes.map((p) => (
              <div
                key={p.provider}
                className="cp-card-subtle flex items-start justify-between gap-2 p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {p.source_label}
                  </p>
                  <p className="mt-0.5 text-[var(--text-muted)]">{p.message}</p>
                </div>
                <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-secondary)]">
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Search & Filters */}
      <Card className="mb-6" padding="p-5">
        <form onSubmit={handleSearchSubmit} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                aria-label="Search job title, company, or keywords"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, company, or skill keywords (e.g. Python, Razorpay, Backend)..."
                className="cp-input py-2.5 pr-3 pl-10"
              />
            </div>

            <div className="flex shrink-0 gap-2">
              <button type="submit" className="cp-btn-primary px-5 py-2.5 text-xs">
                Search Jobs
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                className="cp-btn-secondary px-4 py-2.5 text-xs"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              aria-label="Filter by location"
              value={locationFilter}
              onChange={(e) => {
                setOffset(0)
                setLocationFilter(e.target.value)
              }}
              placeholder="Location (e.g. Bengaluru, Remote)"
              className="cp-input px-3 py-2 text-xs"
            />

            <select
              aria-label="Filter by work mode"
              value={workMode}
              onChange={(e) => {
                setOffset(0)
                setWorkMode(e.target.value)
              }}
              className="cp-input px-3 py-2 text-xs"
            >
              {WORK_MODE_OPTIONS.map((o) => (
                <option key={o.value || 'all-wm'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by job type"
              value={jobType}
              onChange={(e) => {
                setOffset(0)
                setJobType(e.target.value)
              }}
              className="cp-input px-3 py-2 text-xs"
            >
              {JOB_TYPE_OPTIONS.map((o) => (
                <option key={o.value || 'all-jt'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by experience level"
              value={experienceLevel}
              onChange={(e) => {
                setOffset(0)
                setExperienceLevel(e.target.value)
              }}
              className="cp-input px-3 py-2 text-xs"
            >
              {EXPERIENCE_LEVEL_OPTIONS.map((o) => (
                <option key={o.value || 'all-exp'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) => {
                setOffset(0)
                setSourceFilter(e.target.value)
              }}
              className="cp-input px-3 py-2 text-xs"
            >
              {DISCOVERY_SOURCE_OPTIONS.map((o) => (
                <option key={o.value || 'all-src'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
          <span>
            Showing {discoveryData.items.length} of {discoveryData.total}{' '}
            listing(s)
            {discoveryData.last_synced_at
              ? ` • Cache updated ${formatShortDate(discoveryData.last_synced_at)}`
              : ''}
          </span>
          <span className="inline-flex items-center gap-1">
            <Info className="h-3.5 w-3.5" />
            Keyword overlap uses your latest saved resume locally (no AI credits spent browsing).
          </span>
        </div>
      </Card>

      {isLoading ? (
        <LoadingState message="Searching discovered roles..." />
      ) : discoveryData.items.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No matching job listings found"
          description="Try clearing search filters or click Refresh Feeds to sync verified portals and remote job listings."
          action={
            <button
              type="button"
              onClick={handleResetFilters}
              className="cp-btn-primary px-4 py-2 text-xs"
            >
              Clear All Filters
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {discoveryData.items.map((item) => {
            const isCuratedPortal = item.external_source === 'curated'
            const trackedApp = trackedByDiscoveredId[item.id]
            const isSaving = Boolean(savingJobIds[item.id])
            const safeUrl = isSafeHttpUrl(item.apply_url) ? item.apply_url : null
            const overlap = item.skill_overlap

            return (
              <Card key={item.id} padding="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          isCuratedPortal
                            ? 'border-indigo-500/30 bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {isCuratedPortal
                          ? 'Official Career Portal'
                          : 'Individual Job Listing'}
                      </span>

                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                        {item.source_label}
                      </span>

                      {item.work_mode && (
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[var(--text-secondary)]">
                          {item.work_mode}
                        </span>
                      )}

                      {item.is_external_remote && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                          <Globe className="h-3 w-3" />
                          Remote • Global
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2.5 text-lg font-bold text-[var(--text-primary)]">
                      {item.title}
                    </h2>

                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-secondary)]">
                        <Building2 className="h-3.5 w-3.5" />
                        {item.company_name}
                      </span>
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {item.location}
                        </span>
                      )}
                      {item.posted_at && (
                        <span>
                          {isCuratedPortal
                            ? `Verified ${formatShortDate(item.posted_at)}`
                            : `Posted ${formatShortDate(item.posted_at)}`}
                        </span>
                      )}
                      {item.salary_text && <span>{item.salary_text}</span>}
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {item.description_preview}
                    </p>

                    {item.tags?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.tags.slice(0, 8).map((tag) => (
                          <span
                            key={`${item.id}-${tag}`}
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {overlap && (
                      <div
                        className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-500/20 bg-[var(--accent-soft)] px-3 py-2 text-xs"
                        title={overlap.disclaimer}
                      >
                        <span className="font-bold text-[var(--accent-text)]">
                          Resume Skill Overlap: {overlap.overlap_count} skill(s) (
                          {overlap.match_percentage}%)
                        </span>
                        {overlap.matching_skills.length > 0 && (
                          <span className="text-[var(--text-secondary)]">
                            • {overlap.matching_skills.slice(0, 5).join(', ')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions column */}
                  <div className="flex shrink-0 flex-wrap gap-2 lg:w-56 lg:flex-col">
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cp-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs"
                      >
                        <span>
                          {isCuratedPortal
                            ? 'Explore Opportunities'
                            : 'Apply on Employer Site'}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}

                    {trackedApp ? (
                      <Link
                        to={`/applications/${trackedApp.id}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/15 dark:text-emerald-300"
                      >
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        <span>
                          Tracked ({getStatusMeta(trackedApp.status).label})
                        </span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSaveJob(item)}
                        disabled={isSaving}
                        className="cp-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs"
                      >
                        {isSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Bookmark className="h-3.5 w-3.5" />
                        )}
                        <span>{isSaving ? 'Saving...' : 'Save Job'}</span>
                      </button>
                    )}

                    {!trackedApp && (
                      <button
                        type="button"
                        onClick={() => openQuickApplyModal(item)}
                        className="cp-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500" />
                        <span>Quick Apply &amp; Track</span>
                      </button>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openDetailDrawer(item)}
                        className="cp-btn-secondary flex-1 px-3 py-2 text-xs"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => launchJobMatch(item)}
                        className="cp-btn-secondary inline-flex flex-1 items-center justify-center gap-1 px-3 py-2 text-xs"
                      >
                        <Sparkles className="h-3 w-3 text-indigo-500" />
                        <span>AI Match</span>
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-[var(--text-muted)]">
              Showing {offset + 1}–
              {Math.min(offset + discoveryData.items.length, discoveryData.total)}{' '}
              of {discoveryData.total}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_LIMIT))}
                className="cp-btn-secondary px-4 py-2 text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!discoveryData.has_more}
                onClick={() => setOffset((prev) => prev + PAGE_LIMIT)}
                className="cp-btn-secondary px-4 py-2 text-xs disabled:opacity-40"
              >
                Next Page
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Listing Details Modal */}
      {detailModalJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setDetailModalJob(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="discovery-detail-title"
            onClick={(e) => e.stopPropagation()}
            className="cp-card max-h-[88vh] w-full max-w-2xl overflow-y-auto p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                    {detailModalJob.external_source === 'curated'
                      ? 'Official Career Portal'
                      : 'Individual Job Listing'}
                  </span>
                  {detailModalJob.posted_at && (
                    <span className="text-xs text-[var(--text-muted)]">
                      {detailModalJob.external_source === 'curated'
                        ? `Verified ${formatShortDate(detailModalJob.posted_at)}`
                        : `Posted ${formatShortDate(detailModalJob.posted_at)}`}
                    </span>
                  )}
                </div>
                <h2
                  id="discovery-detail-title"
                  className="text-lg font-bold text-[var(--text-primary)]"
                >
                  {detailModalJob.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {detailModalJob.company_name}
                  {detailModalJob.location ? ` • ${detailModalJob.location}` : ''}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close job details"
                onClick={() => setDetailModalJob(null)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isLoadingDetail ? (
              <div className="flex items-center gap-2 py-6 text-xs text-[var(--text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                <span>Loading complete description...</span>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">
                  {detailModalJob.description || detailModalJob.description_preview}
                </p>

                {detailModalJob.skill_overlap && (
                  <div className="cp-card-subtle p-3.5 text-xs">
                    <p className="font-bold text-[var(--accent-text)]">
                      Resume Overlap: {detailModalJob.skill_overlap.overlap_count}{' '}
                      matching skill(s) ({detailModalJob.skill_overlap.match_percentage}%)
                    </p>
                    <p className="mt-1 text-[var(--text-muted)]">
                      {detailModalJob.skill_overlap.disclaimer}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
                  {isSafeHttpUrl(detailModalJob.apply_url) && (
                    <a
                      href={detailModalJob.apply_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                    >
                      <span>
                        {detailModalJob.external_source === 'curated'
                          ? 'Explore Opportunities'
                          : 'Apply on Employer Site'}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => launchJobMatch(detailModalJob)}
                    className="cp-btn-secondary px-4 py-2 text-xs"
                  >
                    Analyze AI Job Match
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ApplicationFormModal
        isOpen={Boolean(quickTrackInitial)}
        title="Quick Apply & Track Application"
        subtitle="Record this application in your tracker after applying on the employer's site."
        initialData={quickTrackInitial}
        resumes={resumes}
        onClose={() => setQuickTrackInitial(null)}
        onCreated={(created) => {
          setQuickTrackInitial(null)
          if (created.discovered_job_id) {
            setTrackedByDiscoveredId((prev) => ({
              ...prev,
              [created.discovered_job_id]: created,
            }))
          }
          setSuccessMessage(
            `Tracked "${created.job_title}" as ${getStatusMeta(created.status).label}.`
          )
        }}
      />
    </WorkspaceShell>
  )
}
