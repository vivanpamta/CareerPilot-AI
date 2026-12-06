import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Clock,
  FileText,
  History,
  Loader2,
  MessageSquare,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  deleteMockInterview,
  fetchInterviewHistory,
  fetchPredefinedRoles,
  fetchResumeHistory,
  getApiErrorMessage,
  startMockInterview,
} from '../api/client'
import { AppHeader } from '../components/AppHeader'
import { ConfirmDialog } from '../components/ConfirmDialog'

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

const INTERVIEW_TYPES = ['Technical', 'HR / Behavioral', 'Mixed']
const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced']
const QUESTION_COUNTS = [5, 10, 15]

function getStatusBadge(status) {
  if (status === 'completed') {
    return {
      label: 'Completed',
      classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    }
  }
  if (status === 'ended_early') {
    return {
      label: 'Ended Early',
      classes: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    }
  }
  return {
    label: 'In Progress',
    classes: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  }
}

export function MockInterviewSetup() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'history' ? 'history' : 'setup'

  const [roles, setRoles] = useState(FALLBACK_ROLES)
  const [resumes, setResumes] = useState([])
  const [history, setHistory] = useState([])

  const [selectedRole, setSelectedRole] = useState(FALLBACK_ROLES[0])
  const [useCustomRole, setUseCustomRole] = useState(false)
  const [customRoleInput, setCustomRoleInput] = useState('')
  const [interviewType, setInterviewType] = useState('Technical')
  const [difficulty, setDifficulty] = useState('Intermediate')
  const [totalQuestions, setTotalQuestions] = useState(5)
  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [jobDescription, setJobDescription] = useState('')

  const [isLoadingInit, setIsLoadingInit] = useState(true)
  const [isStarting, setIsStarting] = useState(false)
  const [pendingDeleteInterview, setPendingDeleteInterview] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      fetchPredefinedRoles().catch(() => FALLBACK_ROLES),
      fetchResumeHistory(),
      fetchInterviewHistory(),
    ])
      .then(([roleList, resumeList, interviewList]) => {
        if (!active) return
        if (Array.isArray(roleList) && roleList.length > 0) {
          setRoles(roleList)
          setSelectedRole(roleList[0])
        }
        setResumes(resumeList)
        setHistory(interviewList)
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load Mock Interview workspace.')
        )
      })
      .finally(() => {
        if (active) setIsLoadingInit(false)
      })
    return () => {
      active = false
    }
  }, [])

  const switchTab = (tab) => {
    if (tab === 'history') {
      setSearchParams({ tab: 'history' })
    } else {
      setSearchParams({})
    }
  }

  const handleStart = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    const roleName = useCustomRole ? customRoleInput.trim() : selectedRole
    if (roleName.length < 2) {
      setErrorMessage('Please enter an interview role (at least 2 characters).')
      return
    }

    setIsStarting(true)
    try {
      const created = await startMockInterview({
        role: roleName,
        interviewType,
        difficulty,
        totalQuestions: Number(totalQuestions),
        resumeAnalysisId: selectedResumeId ? Number(selectedResumeId) : null,
        jobDescription: jobDescription.trim() || null,
      })
      navigate(`/mock-interviews/${created.id}/live`)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not start the mock interview.')
      )
    } finally {
      setIsStarting(false)
    }
  }

  const confirmDeleteInterview = async () => {
    if (!pendingDeleteInterview) return
    const interviewId = pendingDeleteInterview.id
    setErrorMessage('')
    setDeletingId(interviewId)
    try {
      await deleteMockInterview(interviewId)
      setHistory((prev) => prev.filter((item) => item.id !== interviewId))
      setPendingDeleteInterview(null)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Failed to delete interview session.')
      )
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader subtitle="AI Mock Interview System" />

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              AI Mock Interviews
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Practice one-on-one interviews tailored to your role, resume, and
              job description with detailed rubric feedback.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => switchTab('setup')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'setup'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Interview Setup</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('history')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'history'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>History & Reports ({history.length})</span>
            </button>
          </div>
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

        {activeTab === 'setup' ? (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-2.5">
              <MessageSquare className="h-5 w-5 text-indigo-400" />
              <h2 className="text-lg font-semibold text-white">
                Configure Your Interview Session
              </h2>
            </div>

            {isLoadingInit ? (
              <div className="flex items-center gap-2 py-8 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                <span>Loading roles and saved resumes...</span>
              </div>
            ) : (
              <form onSubmit={handleStart} noValidate className="space-y-6">
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="interview-role-select"
                        className="text-xs font-medium text-slate-300"
                      >
                        Interview Role *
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
                        id="interview-custom-role"
                        type="text"
                        value={customRoleInput}
                        onChange={(e) => setCustomRoleInput(e.target.value)}
                        placeholder="e.g. Site Reliability Engineer"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />
                    ) : (
                      <select
                        id="interview-role-select"
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      >
                        {roles.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="interview-resume-select"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Personalize With Resume (Optional)
                    </label>
                    <select
                      id="interview-resume-select"
                      value={selectedResumeId}
                      onChange={(e) => setSelectedResumeId(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="">
                        No resume (role-based questions only)
                      </option>
                      {resumes.map((res) => (
                        <option key={res.id} value={res.id}>
                          {res.original_filename} ({res.overall_score}/100)
                        </option>
                      ))}
                    </select>
                    {resumes.length === 0 && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        Optional: upload a resume in{' '}
                        <Link
                          to="/resume-analysis"
                          className="text-indigo-400 hover:underline"
                        >
                          Resume Analysis
                        </Link>{' '}
                        to personalize questions.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-5 md:grid-cols-3">
                  <div>
                    <span className="mb-2 block text-xs font-medium text-slate-300">
                      Interview Type
                    </span>
                    <div className="space-y-2">
                      {INTERVIEW_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setInterviewType(type)}
                          className={`w-full rounded-xl border px-3.5 py-2 text-left text-sm font-medium transition ${
                            interviewType === type
                              ? 'border-indigo-500 bg-indigo-600/20 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-2 block text-xs font-medium text-slate-300">
                      Difficulty Level
                    </span>
                    <div className="space-y-2">
                      {DIFFICULTIES.map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setDifficulty(level)}
                          className={`w-full rounded-xl border px-3.5 py-2 text-left text-sm font-medium transition ${
                            difficulty === level
                              ? 'border-indigo-500 bg-indigo-600/20 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-2 block text-xs font-medium text-slate-300">
                      Number of Questions
                    </span>
                    <div className="space-y-2">
                      {QUESTION_COUNTS.map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setTotalQuestions(count)}
                          className={`w-full rounded-xl border px-3.5 py-2 text-left text-sm font-medium transition ${
                            totalQuestions === count
                              ? 'border-indigo-500 bg-indigo-600/20 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          {count} Questions
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="interview-jd-input"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Job Description (Optional)
                  </label>
                  <textarea
                    id="interview-jd-input"
                    rows={4}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste a target job description to tailor questions to specific role requirements..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5">
                  <p className="text-xs text-slate-400">
                    Questions are generated one at a time and evaluated using a
                    fixed weighted rubric.
                  </p>

                  <button
                    type="submit"
                    disabled={isStarting}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
                  >
                    {isStarting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Starting Interview...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Start Interview</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Previous Mock Interviews
              </h2>
              <button
                type="button"
                onClick={() => switchTab('setup')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
              >
                <Play className="h-3.5 w-3.5" />
                <span>New Interview</span>
              </button>
            </div>

            {history.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-8 text-center">
                <MessageSquare className="mx-auto h-10 w-10 text-slate-600" />
                <p className="mt-3 text-sm text-slate-400">
                  You haven&apos;t taken any mock interviews yet.
                </p>
                <button
                  type="button"
                  onClick={() => switchTab('setup')}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <span>Start Your First Interview</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((item) => {
                  const badge = getStatusBadge(item.status)
                  const isActive = item.status === 'in_progress'
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-white">
                            {item.role}
                          </h3>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {item.interview_type} • {item.difficulty} •{' '}
                          {item.answered_questions}/{item.total_questions}{' '}
                          answered •{' '}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(item.created_at).toLocaleString()}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {item.overall_score !== null && (
                          <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-center">
                            <span className="text-sm font-bold text-indigo-300">
                              {item.overall_score}/100
                            </span>
                          </div>
                        )}

                        <Link
                          to={
                            isActive
                              ? `/mock-interviews/${item.id}/live`
                              : `/mock-interviews/${item.id}/report`
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>
                            {isActive ? 'Resume' : 'View Report'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>

                        <button
                          type="button"
                          aria-label={`Delete interview ${item.role}`}
                          disabled={deletingId === item.id}
                          onClick={() => setPendingDeleteInterview(item)}
                          className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
                        >
                          {deletingId === item.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </main>

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteInterview)}
        title="Delete Mock Interview?"
        message={`Are you sure you want to delete the "${pendingDeleteInterview?.role || ''}" interview session and its report?`}
        confirmLabel="Delete Interview"
        isProcessing={Boolean(deletingId)}
        onConfirm={confirmDeleteInterview}
        onCancel={() => setPendingDeleteInterview(null)}
      />
    </div>
  )
}
