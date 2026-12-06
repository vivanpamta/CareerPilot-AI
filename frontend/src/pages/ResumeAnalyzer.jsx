import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  History,
  Info,
  Lightbulb,
  Loader2,
  LogOut,
  Sparkles,
  Trash2,
  UploadCloud,
  User as UserIcon,
  X,
} from 'lucide-react'
import {
  analyzeResume,
  deleteResumeAnalysis,
  fetchResumeAnalysis,
  fetchResumeHistory,
  getApiErrorMessage,
} from '../api/client'
import { useAuth } from '../context/useAuth'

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

function getScoreTone(score) {
  if (score >= 75) {
    return {
      text: 'text-emerald-400',
      bar: 'bg-emerald-500',
      badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
      label: 'Strong',
    }
  }
  if (score >= 50) {
    return {
      text: 'text-amber-400',
      bar: 'bg-amber-500',
      badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
      label: 'Moderate',
    }
  }
  return {
    text: 'text-rose-400',
    bar: 'bg-rose-500',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    label: 'Needs Work',
  }
}

function BulletCard({ title, items, emptyText, icon: Icon, iconClass }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <Icon className={`h-5 w-5 ${iconClass}`} />
        <h3 className="text-base font-semibold text-white">{title}</h3>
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
        <p className="text-sm text-slate-500">{emptyText}</p>
      )}
    </div>
  )
}

function TagGroup({ title, items, emptyText }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
        {title}
      </h4>
      {items && items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item, idx) => (
            <span
              key={`${title}-${idx}`}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200"
            >
              {item}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-500">{emptyText}</p>
      )}
    </div>
  )
}

export function ResumeAnalyzer() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const [selectedFile, setSelectedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [loadingDetailId, setLoadingDetailId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [history, setHistory] = useState([])
  const [activeAnalysis, setActiveAnalysis] = useState(null)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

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

  const handleDeleteHistory = async (event, analysisId) => {
    event.stopPropagation()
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-4">
            <Link to="/dashboard" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <span className="text-lg font-semibold tracking-tight text-white">
                  CareerPilot AI
                </span>
                <p className="text-xs text-slate-400">AI Resume Analyzer</p>
              </div>
            </Link>

            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-sm sm:flex">
              <UserIcon className="h-4 w-4 text-indigo-400" />
              <span className="font-medium text-slate-200">
                {user?.full_name}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            AI Resume Analysis
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Upload your PDF or DOCX resume (max 5 MB) for structured feedback,
            section scores, and improvement tips.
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
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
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
                    ? 'border-indigo-400 bg-indigo-500/10'
                    : 'border-slate-700 bg-slate-950/70 hover:border-slate-600'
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
                <UploadCloud className="mx-auto h-9 w-9 text-indigo-400" />
                <p className="mt-3 text-sm font-medium text-white">
                  Drag & drop your resume here
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  or click to browse (.pdf, .docx • up to 5 MB)
                </p>
              </div>

              {selectedFile && (
                <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-indigo-400" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-200">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatFileSize(selectedFile.size)}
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
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!selectedFile || isAnalyzing}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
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
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="mb-3 flex items-center gap-2">
                <History className="h-4 w-4 text-indigo-400" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                  Analysis History
                </h2>
              </div>

              {isLoadingHistory ? (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  <span>Loading history...</span>
                </div>
              ) : history.length === 0 ? (
                <p className="py-2 text-sm text-slate-500">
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
                              ? 'border-indigo-500 bg-indigo-500/10'
                              : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-200">
                              {item.original_filename}
                            </p>
                            <p className="text-xs text-slate-500">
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
                              <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                            ) : (
                              <button
                                type="button"
                                aria-label={`Delete ${item.original_filename}`}
                                disabled={deletingId === item.id}
                                onClick={(e) => handleDeleteHistory(e, item.id)}
                                className="rounded-lg p-1 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-50"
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
            </section>
          </div>

          <div className="lg:col-span-8">
            {!analysis ? (
              <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center">
                <FileText className="h-12 w-12 text-slate-600" />
                <h2 className="mt-4 text-lg font-semibold text-white">
                  No Resume Analysis Selected
                </h2>
                <p className="mt-2 max-w-md text-sm text-slate-400">
                  Upload a PDF or DOCX resume on the left, or pick a saved entry
                  from your history to inspect scores and recommendations.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                          {activeAnalysis.file_type.toUpperCase()} •{' '}
                          {formatFileSize(activeAnalysis.file_size_bytes)}
                        </span>
                        <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                          {activeAnalysis.model_used}
                        </span>
                      </div>
                      <h2 className="mt-2.5 text-xl font-bold text-white">
                        {activeAnalysis.original_filename}
                      </h2>
                      <p className="mt-1 text-xs text-slate-400">
                        Analyzed on{' '}
                        {new Date(activeAnalysis.created_at).toLocaleString()}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950 px-5 py-3 text-center">
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                        Overall Score
                      </p>
                      <p className={`mt-1 text-3xl font-bold ${overallTone.text}`}>
                        {analysis.overall_score}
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
                      className={`h-full rounded-full transition-all ${overallTone.bar}`}
                      style={{ width: `${analysis.overall_score}%` }}
                    />
                  </div>

                  <div className="mt-5">
                    <h3 className="text-sm font-semibold text-white">
                      Professional Summary Assessment
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                      {analysis.professional_summary}
                    </p>
                  </div>

                  <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>{analysis.disclaimer}</span>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <h3 className="mb-4 text-base font-semibold text-white">
                    Section-Wise Scores
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {SECTION_LABELS.map(({ key, label }) => {
                      const score = analysis.section_scores?.[key] ?? 0
                      const tone = getScoreTone(score)
                      return (
                        <div key={key}>
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-300">
                              {label}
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
                        </div>
                      )
                    })}
                  </div>
                </section>

                <div className="grid gap-5 md:grid-cols-2">
                  <BulletCard
                    title="Strengths"
                    items={analysis.strengths}
                    emptyText="No major strengths highlighted."
                    icon={CheckCircle2}
                    iconClass="text-emerald-400"
                  />
                  <BulletCard
                    title="Weaknesses"
                    items={analysis.weaknesses}
                    emptyText="No major weaknesses identified."
                    icon={AlertTriangle}
                    iconClass="text-amber-400"
                  />
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <BulletCard
                    title="Improvement Suggestions"
                    items={analysis.improvement_suggestions}
                    emptyText="No improvement suggestions provided."
                    icon={Lightbulb}
                    iconClass="text-indigo-400"
                  />
                  <BulletCard
                    title="Missing Information"
                    items={analysis.missing_information}
                    emptyText="No missing resume details detected."
                    icon={AlertCircle}
                    iconClass="text-rose-400"
                  />
                </div>

                <BulletCard
                  title="Actionable Recommendations"
                  items={analysis.actionable_recommendations}
                  emptyText="No additional recommendations."
                  icon={Sparkles}
                  iconClass="text-indigo-400"
                />

                <section className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                    <h3 className="text-base font-semibold text-white">
                      Formatting & Readability
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {analysis.formatting_and_readability_feedback}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                    <h3 className="text-base font-semibold text-white">
                      Grammar & Writing Quality
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {analysis.grammar_and_writing_feedback}
                    </p>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <h3 className="mb-4 text-base font-semibold text-white">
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
                    <div className="grid gap-4 pt-2 sm:grid-cols-2">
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
                </section>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
