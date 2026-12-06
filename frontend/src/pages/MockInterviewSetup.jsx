import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Clock,
  FileText,
  History,
  Keyboard,
  Loader2,
  MessageSquare,
  Mic,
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
  updateApplication,
} from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { WorkspaceShell } from '../components/WorkspaceShell'
import {
  AlertBanner,
  Card,
  PageHeader,
} from '../components/ui/PagePrimitives'
import { getScoreTone } from '../components/ui/themeTones'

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
      classes:
        'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    }
  }
  if (status === 'ended_early') {
    return {
      label: 'Ended Early',
      classes:
        'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    }
  }
  return {
    label: 'In Progress',
    classes:
      'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  }
}

export function MockInterviewSetup() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const navState = location.state || null
  const activeTab = searchParams.get('tab') === 'history' ? 'history' : 'setup'

  const [roles, setRoles] = useState(FALLBACK_ROLES)
  const [resumes, setResumes] = useState([])
  const [history, setHistory] = useState([])

  const [selectedRole, setSelectedRole] = useState(FALLBACK_ROLES[0])
  const [useCustomRole, setUseCustomRole] = useState(false)
  const [customRoleInput, setCustomRoleInput] = useState('')
  const [interviewMode, setInterviewMode] = useState('text')
  const [interactionStyle, setInteractionStyle] = useState('conversational')
  const [interviewType, setInterviewType] = useState('Technical')
  const [difficulty, setDifficulty] = useState('Intermediate')
  const [totalQuestions, setTotalQuestions] = useState(5)
  const [selectedResumeId, setSelectedResumeId] = useState('')
  const [jobDescription, setJobDescription] = useState('')

  const speechRecognitionAvailable =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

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
        const validRoles =
          Array.isArray(roleList) && roleList.length > 0
            ? roleList
            : FALLBACK_ROLES
        setRoles(validRoles)

        const prefillRole = (navState?.prefillRole || '').trim()
        if (prefillRole) {
          const matched = validRoles.find(
            (r) => r.toLowerCase() === prefillRole.toLowerCase()
          )
          if (matched) {
            setSelectedRole(matched)
            setUseCustomRole(false)
          } else {
            setUseCustomRole(true)
            setCustomRoleInput(prefillRole)
          }
        } else {
          setSelectedRole(validRoles[0])
        }

        setResumes(resumeList)
        const prefillResumeId = navState?.prefillResumeId
        if (
          prefillResumeId &&
          resumeList.some((r) => String(r.id) === String(prefillResumeId))
        ) {
          setSelectedResumeId(String(prefillResumeId))
        }
        if (navState?.prefillJobDescription) {
          setJobDescription(String(navState.prefillJobDescription))
        }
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
  }, [navState])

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
        interactionStyle,
      })
      let linkWarning = ''
      if (navState?.applicationId) {
        try {
          await updateApplication(navState.applicationId, {
            mock_interview_id: created.id,
          })
        } catch (linkError) {
          const reason = getApiErrorMessage(
            linkError,
            'Could not link the interview back to the job application.'
          )
          console.warn('Mock interview application link failed:', reason)
          linkWarning = `Mock interview started, but automatic linking to application #${navState.applicationId} failed: ${reason}`
        }
      }
      navigate(
        interviewMode === 'voice'
          ? `/mock-interviews/${created.id}/live?mode=voice`
          : `/mock-interviews/${created.id}/live`,
        linkWarning ? { state: { linkWarning } } : undefined
      )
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
    <WorkspaceShell subtitle="AI Mock Interview System" maxWidthClass="max-w-5xl">
      <PageHeader
        eyebrow="Interactive Interview Simulator"
        title="AI Mock Interviews"
        description="Practice one-on-one interviews tailored to your target role, resume, and job description with weighted rubric scoring."
        actions={
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xs">
            <button
              type="button"
              onClick={() => switchTab('setup')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'setup'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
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
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>History &amp; Reports ({history.length})</span>
            </button>
          </div>
        }
      />

      <AlertBanner type="error" message={errorMessage} />

      {activeTab === 'setup' ? (
        <Card padding="p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Configure Your Interview Session
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Questions are generated dynamically one at a time based on your
                selected setup.
              </p>
            </div>
          </div>

          {isLoadingInit ? (
            <div className="flex items-center gap-2 py-8 text-sm text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              <span>Loading roles and saved resumes...</span>
            </div>
          ) : (
            <form onSubmit={handleStart} noValidate className="space-y-6">
              <div>
                <span className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                  Interview Mode
                </span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    data-testid="mode-select-text"
                    onClick={() => setInterviewMode('text')}
                    aria-pressed={interviewMode === 'text'}
                    className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                      interviewMode === 'text'
                        ? 'border-indigo-500 bg-[var(--accent-soft)] shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        interviewMode === 'text'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                      }`}
                    >
                      <Keyboard className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        Text-Based Interview
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                        Read each prompt and type written responses at your own
                        pace with detailed rubric grading.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="mode-select-voice"
                    onClick={() => setInterviewMode('voice')}
                    aria-pressed={interviewMode === 'voice'}
                    className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                      interviewMode === 'voice'
                        ? 'border-indigo-500 bg-[var(--accent-soft)] shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        interviewMode === 'voice'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                      }`}
                    >
                      <Mic className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          Voice-Based Interview
                        </p>
                        <span className="rounded-full border border-indigo-500/30 bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                          Interactive Audio
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                        AI reads questions aloud. Speak your answer with
                        real-time editable speech-to-text transcription.
                      </p>
                    </div>
                  </button>
                </div>

                {interviewMode === 'voice' && !speechRecognitionAvailable && (
                  <p className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
                    Speech recognition is unavailable in this browser. Voice
                    question playback (if supported) and full typing fallback
                    will still work cleanly during the session.
                  </p>
                )}
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                  Interview Style
                </span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    data-testid="style-select-conversational"
                    onClick={() => setInteractionStyle('conversational')}
                    aria-pressed={interactionStyle === 'conversational'}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      interactionStyle === 'conversational'
                        ? 'border-indigo-500 bg-[var(--accent-soft)] shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--text-primary)]">
                        Conversational AI
                      </span>
                      <span className="rounded-full border border-indigo-500/30 bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                        Adaptive
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Dynamic follow-up questions, clarifications, practical
                      examples, and adaptive difficulty based on your answers.
                    </p>
                  </button>

                  <button
                    type="button"
                    data-testid="style-select-standard"
                    onClick={() => setInteractionStyle('standard')}
                    aria-pressed={interactionStyle === 'standard'}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      interactionStyle === 'standard'
                        ? 'border-indigo-500 bg-[var(--accent-soft)] shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      Standard Q&amp;A
                    </span>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Sequential questions at fixed session difficulty with
                      detailed per-question rubric feedback after every answer.
                    </p>
                  </button>
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor={
                        useCustomRole
                          ? 'interview-custom-role'
                          : 'interview-role-select'
                      }
                      className="text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Interview Role *
                    </label>
                    <button
                      type="button"
                      onClick={() => setUseCustomRole((prev) => !prev)}
                      className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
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
                      className="cp-input px-3.5 py-2.5"
                    />
                  ) : (
                    <select
                      id="interview-role-select"
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value)}
                      className="cp-input px-3.5 py-2.5"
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
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Personalize With Resume (Optional)
                  </label>
                  <select
                    id="interview-resume-select"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="cp-input px-3.5 py-2.5"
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
                    <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                      Optional: upload a resume in{' '}
                      <Link
                        to="/resume-analysis"
                        className="font-semibold text-[var(--accent-text)] hover:underline"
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
                  <span className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                    Interview Type
                  </span>
                  <div className="space-y-2">
                    {INTERVIEW_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setInterviewType(type)}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                          interviewType === type
                            ? 'border-indigo-500 bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                    Difficulty Level
                  </span>
                  <div className="space-y-2">
                    {DIFFICULTIES.map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setDifficulty(level)}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                          difficulty === level
                            ? 'border-indigo-500 bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                    Number of Questions
                  </span>
                  <div className="space-y-2">
                    {QUESTION_COUNTS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setTotalQuestions(count)}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                          totalQuestions === count
                            ? 'border-indigo-500 bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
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
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Job Description (Optional)
                </label>
                <textarea
                  id="interview-jd-input"
                  rows={4}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste a target job description to tailor questions to specific role requirements..."
                  className="cp-input px-3.5 py-2.5"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-5">
                <p className="text-xs text-[var(--text-muted)]">
                  Each answer is scored on a fixed 5-dimension rubric (Technical
                  Correctness, Understanding, Relevance, Clarity, Completeness).
                </p>

                <button
                  type="submit"
                  disabled={isStarting}
                  className="cp-btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm"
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
        </Card>
      ) : (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Previous Mock Interviews
            </h2>
            <button
              type="button"
              onClick={() => switchTab('setup')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
            >
              <Play className="h-3.5 w-3.5" />
              <span>New Interview</span>
            </button>
          </div>

          {history.length === 0 ? (
            <div className="cp-card-subtle border-dashed p-8 text-center">
              <MessageSquare className="mx-auto h-10 w-10 text-[var(--text-faint)]" />
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                You haven&apos;t taken any mock interviews yet.
              </p>
              <button
                type="button"
                onClick={() => switchTab('setup')}
                className="cp-btn-primary mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs"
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
                    className="cp-card-subtle flex flex-wrap items-center justify-between gap-4 p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-[var(--text-primary)]">
                          {item.role}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        {item.interaction_style === 'conversational' && (
                          <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                            Conversational
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {item.interview_type} • {item.difficulty} •{' '}
                        {item.answered_questions}/{item.total_questions}{' '}
                        answered •{' '}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(item.created_at).toLocaleString()}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {item.overall_score !== null && (
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold ${
                            getScoreTone(item.overall_score).badge
                          }`}
                        >
                          {item.overall_score}/100
                        </span>
                      )}

                      <Link
                        to={
                          isActive
                            ? `/mock-interviews/${item.id}/live`
                            : `/mock-interviews/${item.id}/report`
                        }
                        className="cp-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>{isActive ? 'Resume' : 'View Report'}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>

                      {isActive && (
                        <Link
                          to={`/mock-interviews/${item.id}/live?mode=voice`}
                          className="cp-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs"
                        >
                          <Mic className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                          <span>Voice</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        aria-label={`Delete interview ${item.role}`}
                        disabled={deletingId === item.id}
                        onClick={() => setPendingDeleteInterview(item)}
                        className="cp-btn-secondary p-2 text-[var(--text-muted)] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300 disabled:opacity-50"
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
        </Card>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteInterview)}
        title="Delete Mock Interview?"
        message={`Are you sure you want to delete the "${pendingDeleteInterview?.role || ''}" interview session and its report?`}
        confirmLabel="Delete Interview"
        isProcessing={Boolean(deletingId)}
        onConfirm={confirmDeleteInterview}
        onCancel={() => setPendingDeleteInterview(null)}
      />
    </WorkspaceShell>
  )
}
