import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  History,
  Info,
  Lightbulb,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import {
  analyzeResume,
  deleteResumeAnalysis,
  fetchResumeAnalysis,
  fetchResumeHistory,
  getApiErrorMessage,
} from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { ScoreBarChart, ScoreRing } from '../components/ui/DataVisuals'
import {
  AlertBanner,
  Card,
  EmptyState,
  PageHeader,
} from '../components/ui/PagePrimitives'
import { getScoreTone } from '../components/ui/themeTones'

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.pdf', '.docx']

const SECTION_LABELS = [
  { key: 'professional_summary', label: 'Professional Summary' },
  { key: 'technical_skills', label: 'Technical Skills' },
  { key: 'soft_skills', label: 'Soft Skills' },
  { key: 'education', label: 'Education' },
  { key: 'projects', label: 'Projects' },
  { key: 'experience', label: 'Work Experience / Internships' },
  { key: 'certifications', label: 'Certifications' },
  { key: 'achievements', label: 'Achievements' },
  { key: 'formatting_and_readability', label: 'Formatting & Readability' },
  { key: 'grammar_and_writing', label: 'Grammar & Writing Quality' },
]

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function BulletCard({ title, items, emptyText, icon: Icon, iconClass }) {
  return (
    <Card padding="p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-subtle)]">
          <Icon className={`h-4 w-4 ${iconClass}`} />
        </div>
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          {title}
        </h3>
      </div>
      {items && items.length > 0 ? (
        <ul className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {items.map((item, idx) => (
            <li key={`${title}-${idx}`} className="flex items-start gap-2.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--text-muted)]">{emptyText}</p>
      )}
    </Card>
  )
}

function TagGroup({ title, items, emptyText }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        {title}
      </h4>
      {items && items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item, idx) => (
            <span
              key={`${title}-${idx}`}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
            >
              {item}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[var(--text-faint)]">{emptyText}</p>
      )}
    </div>
  )
}

export function ResumeAnalyzer() {
  const fileInputRef = useRef(null)

  const [selectedFile, setSelectedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [loadingDetailId, setLoadingDetailId] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [history, setHistory] = useState([])
  const [activeAnalysis, setActiveAnalysis] = useState(null)

  const refreshHistory = useCallback(async () => {
    setIsLoadingHistory(true)
    try {
      const items = await fetchResumeHistory()
      setHistory(items)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to load resume analysis history.')
      )
    } finally {
      setIsLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchResumeHistory()
      .then(async (items) => {
        if (!active) return
        setHistory(items)
        if (items.length > 0) {
          const detail = await fetchResumeAnalysis(items[0].id)
          if (active) setActiveAnalysis(detail)
        }
      })
      .catch((error) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(error, 'Failed to load resume analysis history.')
        )
      })
      .finally(() => {
        if (active) setIsLoadingHistory(false)
      })
    return () => {
      active = false
    }
  }, [])

  const validateAndSelectFile = (file) => {
    setErrorMessage('')
    setSuccessMessage('')
    if (!file) return

    const lowerName = file.name.toLowerCase()
    const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
    if (!hasValidExt) {
      setSelectedFile(null)
      setErrorMessage('Unsupported file type. Please select a PDF or DOCX file.')
      return
    }

    if (file.size === 0) {
      setSelectedFile(null)
      setErrorMessage('The selected file is empty.')
      return
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSelectedFile(null)
      setErrorMessage('File size exceeds the 5 MB limit.')
      return
    }

    setSelectedFile(file)
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]
    validateAndSelectFile(file)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    validateAndSelectFile(file)
  }

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setErrorMessage('Please select a PDF or DOCX resume first.')
      return
    }

    setErrorMessage('')
    setSuccessMessage('')
    setIsAnalyzing(true)

    try {
      const result = await analyzeResume(selectedFile)
      setActiveAnalysis(result)
      setSuccessMessage(`Analyzed "${result.original_filename}" successfully.`)
      setSelectedFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      await refreshHistory()
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(
          error,
          'Could not analyze this resume. Please try again.'
        )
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
      const detail = await fetchResumeAnalysis(analysisId)
      setActiveAnalysis(detail)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not load the selected analysis.')
      )
    } finally {
      setLoadingDetailId(null)
    }
  }

  const requestDeleteHistory = (event, item) => {
    event.stopPropagation()
    setPendingDelete(item)
  }

  const confirmDeleteHistory = async () => {
    if (!pendingDelete) return
    const analysisId = pendingDelete.id
    setErrorMessage('')
    setSuccessMessage('')
    setDeletingId(analysisId)
    try {
      await deleteResumeAnalysis(analysisId)
      setHistory((prev) => prev.filter((item) => item.id !== analysisId))
      if (activeAnalysis?.id === analysisId) {
        setActiveAnalysis(null)
      }
      setSuccessMessage('Analysis deleted from your history.')
      setPendingDelete(null)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to delete the selected analysis.')
      )
    } finally {
      setDeletingId(null)
    }
  }

  const analysis = activeAnalysis?.analysis
  const overallTone = analysis ? getScoreTone(analysis.overall_score) : null

  const sectionChartItems = analysis
    ? SECTION_LABELS.map(({ key, label }) => ({
        key,
        label,
        score: analysis.section_scores?.[key] ?? 0,
      }))
    : []

  return (
    <WorkspaceShell subtitle="AI Resume Analyzer">
      <PageHeader
        eyebrow="Resume Intelligence"
        title="AI Resume Analysis"
        description="Upload your PDF or DOCX resume (max 5 MB) for section-by-section scoring, extracted profile structure, and targeted improvements."
      />

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <Card padding="p-5">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Upload Resume
            </h2>

            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  fileInputRef.current?.click()
                }
              }}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${
                isDragging
                  ? 'border-indigo-500 bg-[var(--accent-soft)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:border-indigo-500/50 hover:bg-[var(--bg-hover)]'
              }`}
            >
              <input
                ref={fileInputRef}
                id="resume-file-input"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                Drag &amp; drop your resume here
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                or click to browse (.pdf, .docx • up to 5 MB)
              </p>
            </div>

            {selectedFile && (
              <div className="cp-card-subtle mt-4 flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-indigo-500 dark:text-indigo-400" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--text-primary)]">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatFileSize(selectedFile.size)} • Ready to analyze
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Clear selected file"
                  onClick={() => {
                    setSelectedFile(null)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={!selectedFile || isAnalyzing}
              className="cp-btn-primary mt-4 flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing with Gemini AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze Resume</span>
                </>
              )}
            </button>
          </Card>

          <Card padding="p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Analysis History
              </h2>
            </div>

            {isLoadingHistory ? (
              <div className="flex items-center gap-2 py-4 text-sm text-[var(--text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                <span>Loading history...</span>
              </div>
            ) : history.length === 0 ? (
              <p className="py-2 text-sm text-[var(--text-muted)]">
                No analyses saved yet. Upload a resume above to get started.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {history.map((item) => {
                  const tone = getScoreTone(item.overall_score)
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
                            {item.original_filename}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {new Date(item.created_at).toLocaleDateString()} •{' '}
                            {item.file_type.toUpperCase()}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${tone.badge}`}
                          >
                            {item.overall_score}/100
                          </span>
                          {loadingDetailId === item.id ? (
                            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                          ) : (
                            <button
                              type="button"
                              aria-label={`Delete ${item.original_filename}`}
                              disabled={deletingId === item.id}
                              onClick={(e) => requestDeleteHistory(e, item)}
                              className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-50"
                            >
                              {deletingId === item.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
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
          {!analysis ? (
            <EmptyState
              icon={FileText}
              title="No Resume Analysis Selected"
              description="Upload a PDF or DOCX resume on the left, or select a saved analysis from your history to inspect scores and recommendations."
            />
          ) : (
            <div className="space-y-6">
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                        {activeAnalysis.file_type.toUpperCase()} •{' '}
                        {formatFileSize(activeAnalysis.file_size_bytes)}
                      </span>
                      <span className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                        {activeAnalysis.model_used}
                      </span>
                    </div>
                    <h2 className="mt-3 break-words text-xl font-bold text-[var(--text-primary)]">
                      {activeAnalysis.original_filename}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Analyzed on{' '}
                      {new Date(activeAnalysis.created_at).toLocaleString()}
                    </p>

                    <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                      <div
                        className={`h-full rounded-full transition-all ${overallTone.bar}`}
                        style={{ width: `${analysis.overall_score}%` }}
                      />
                    </div>
                  </div>

                  <div className="cp-card-subtle flex shrink-0 items-center justify-center px-5 py-3">
                    <ScoreRing
                      score={analysis.overall_score}
                      label={overallTone.label}
                      size={104}
                      strokeWidth={9}
                    />
                  </div>
                </div>

                <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Professional Summary Assessment
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {analysis.professional_summary}
                  </p>
                </div>

                <div className="cp-card-subtle mt-4 flex items-start gap-2.5 p-3 text-xs text-[var(--text-muted)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{analysis.disclaimer}</span>
                </div>
              </Card>

              <Card>
                <h3 className="mb-4 text-base font-bold text-[var(--text-primary)]">
                  Section-Wise Score Breakdown
                </h3>
                <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  <ScoreBarChart items={sectionChartItems.slice(0, 5)} />
                  <ScoreBarChart items={sectionChartItems.slice(5)} />
                </div>
              </Card>

              <div className="grid gap-5 md:grid-cols-2">
                <BulletCard
                  title="Strengths"
                  items={analysis.strengths}
                  emptyText="No major strengths highlighted."
                  icon={CheckCircle2}
                  iconClass="text-emerald-600 dark:text-emerald-400"
                />
                <BulletCard
                  title="Weaknesses"
                  items={analysis.weaknesses}
                  emptyText="No major weaknesses identified."
                  icon={AlertTriangle}
                  iconClass="text-amber-600 dark:text-amber-400"
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <BulletCard
                  title="Improvement Suggestions"
                  items={analysis.improvement_suggestions}
                  emptyText="No improvement suggestions provided."
                  icon={Lightbulb}
                  iconClass="text-indigo-600 dark:text-indigo-400"
                />
                <BulletCard
                  title="Missing Information"
                  items={analysis.missing_information}
                  emptyText="No missing resume details detected."
                  icon={AlertCircle}
                  iconClass="text-rose-600 dark:text-rose-400"
                />
              </div>

              <BulletCard
                title="Actionable Recommendations"
                items={analysis.actionable_recommendations}
                emptyText="No additional recommendations."
                icon={Sparkles}
                iconClass="text-indigo-600 dark:text-indigo-400"
              />

              <section className="grid gap-5 md:grid-cols-2">
                <Card padding="p-5">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Formatting &amp; Readability
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {analysis.formatting_and_readability_feedback}
                  </p>
                </Card>
                <Card padding="p-5">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Grammar &amp; Writing Quality
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {analysis.grammar_and_writing_feedback}
                  </p>
                </Card>
              </section>

              <Card>
                <h3 className="mb-4 text-base font-bold text-[var(--text-primary)]">
                  Extracted Resume Sections
                </h3>
                <div className="space-y-4">
                  <TagGroup
                    title="Technical Skills"
                    items={analysis.technical_skills}
                    emptyText="No technical skills listed in the uploaded resume."
                  />
                  <TagGroup
                    title="Soft Skills"
                    items={analysis.soft_skills}
                    emptyText="No soft skills explicitly listed in the uploaded resume."
                  />
                  <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
                    <TagGroup
                      title="Education"
                      items={analysis.education}
                      emptyText="No education details listed."
                    />
                    <TagGroup
                      title="Projects"
                      items={analysis.projects}
                      emptyText="No projects listed."
                    />
                    <TagGroup
                      title="Work Experience / Internships"
                      items={analysis.experience}
                      emptyText="No work experience or internships listed."
                    />
                    <TagGroup
                      title="Certifications & Achievements"
                      items={[
                        ...(analysis.certifications || []),
                        ...(analysis.achievements || []),
                      ]}
                      emptyText="No certifications or achievements listed."
                    />
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="Delete Resume Analysis?"
        message={`Are you sure you want to delete the analysis for "${pendingDelete?.original_filename || ''}"? This action cannot be undone.`}
        confirmLabel="Delete Analysis"
        isProcessing={Boolean(deletingId)}
        onConfirm={confirmDeleteHistory}
        onCancel={() => setPendingDelete(null)}
      />
    </WorkspaceShell>
  )
}
