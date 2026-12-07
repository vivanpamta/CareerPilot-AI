import axios from 'axios'

const RAW_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8001'
const API_BASE_URL = String(RAW_API_BASE_URL).trim().replace(/\/+$/, '')

export const TOKEN_STORAGE_KEY = 'careerpilot_access_token'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error?.config?.url || ''
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register')
    if (
      error?.response?.status === 401 &&
      !isAuthAttempt &&
      localStorage.getItem(TOKEN_STORAGE_KEY)
    ) {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      window.dispatchEvent(new Event('careerpilot:unauthorized'))
    }
    return Promise.reject(error)
  }
)

export function getApiErrorMessage(error, fallback = 'Something went wrong.') {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => item?.msg || 'Invalid input.')
      .join(' ')
  }
  if (error?.message) {
    return error.message
  }
  return fallback
}

export async function checkBackendHealth() {
  const response = await apiClient.get('/health')
  return response.data
}

export async function registerUser({ fullName, email, password }) {
  const response = await apiClient.post('/auth/register', {
    full_name: fullName,
    email,
    password,
  })
  return response.data
}

export async function loginUser({ email, password }) {
  const response = await apiClient.post('/auth/login', {
    email,
    password,
  })
  return response.data
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me')
  return response.data
}

// Phase 3: Resume Analysis
export async function analyzeResume(file) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await apiClient.post('/resume/analyze', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 60000,
  })
  return response.data
}

export async function fetchResumeHistory() {
  const response = await apiClient.get('/resume/history')
  return response.data
}

export async function fetchResumeAnalysis(analysisId) {
  const response = await apiClient.get(`/resume/${analysisId}`)
  return response.data
}

export async function deleteResumeAnalysis(analysisId) {
  const response = await apiClient.delete(`/resume/${analysisId}`)
  return response.data
}

// Phase 4A: Job Matching
export async function matchJob({
  resumeAnalysisId,
  jobTitle,
  companyName,
  jobDescription,
}) {
  const response = await apiClient.post(
    '/jobs/match',
    {
      resume_analysis_id: resumeAnalysisId,
      job_title: jobTitle,
      company_name: companyName || null,
      job_description: jobDescription,
    },
    { timeout: 60000 }
  )
  return response.data
}

export async function fetchJobMatchHistory() {
  const response = await apiClient.get('/jobs/history')
  return response.data
}

export async function fetchJobMatch(matchId) {
  const response = await apiClient.get(`/jobs/${matchId}`)
  return response.data
}

export async function deleteJobMatch(matchId) {
  const response = await apiClient.delete(`/jobs/${matchId}`)
  return response.data
}

// Phase 4B: Skill Gap Analysis
export async function fetchPredefinedRoles() {
  const response = await apiClient.get('/skills/roles')
  return response.data
}

export async function analyzeSkillGap({
  resumeAnalysisId,
  targetRole,
  isCustomRole,
}) {
  const response = await apiClient.post(
    '/skills/analyze',
    {
      resume_analysis_id: resumeAnalysisId,
      target_role: targetRole,
      is_custom_role: Boolean(isCustomRole),
    },
    { timeout: 60000 }
  )
  return response.data
}

export async function fetchSkillGapHistory() {
  const response = await apiClient.get('/skills/history')
  return response.data
}

export async function fetchSkillGapAnalysis(analysisId) {
  const response = await apiClient.get(`/skills/${analysisId}`)
  return response.data
}

// Phase 4C: Personalized Learning Roadmap
export async function generateRoadmap({
  skillGapAnalysisId,
  resumeAnalysisId,
  targetRole,
}) {
  const response = await apiClient.post(
    '/roadmaps/generate',
    {
      skill_gap_analysis_id: skillGapAnalysisId || null,
      resume_analysis_id: resumeAnalysisId || null,
      target_role: targetRole || null,
    },
    { timeout: 60000 }
  )
  return response.data
}

export async function fetchRoadmaps() {
  const response = await apiClient.get('/roadmaps')
  return response.data
}

export async function fetchRoadmap(roadmapId) {
  const response = await apiClient.get(`/roadmaps/${roadmapId}`)
  return response.data
}

export async function toggleRoadmapItem(itemId, isCompleted) {
  const response = await apiClient.patch(`/roadmaps/items/${itemId}`, {
    is_completed: isCompleted,
  })
  return response.data
}

// Phase 5: AI Mock Interviews
export async function startMockInterview({
  role,
  interviewType,
  difficulty,
  totalQuestions,
  resumeAnalysisId,
  jobDescription,
  interactionStyle = 'standard',
}) {
  const response = await apiClient.post(
    '/interviews/start',
    {
      role,
      interview_type: interviewType,
      difficulty,
      total_questions: totalQuestions,
      resume_analysis_id: resumeAnalysisId || null,
      job_description: jobDescription || null,
      interaction_style: interactionStyle,
    },
    { timeout: 60000 }
  )
  return response.data
}

export async function submitInterviewAnswer(
  interviewId,
  { questionId, answerText }
) {
  const response = await apiClient.post(
    `/interviews/${interviewId}/answer`,
    {
      question_id: questionId,
      answer_text: answerText,
    },
    { timeout: 60000 }
  )
  return response.data
}

export async function finishMockInterview(interviewId) {
  const response = await apiClient.post(
    `/interviews/${interviewId}/finish`,
    {},
    { timeout: 60000 }
  )
  return response.data
}

export async function fetchInterviewHistory() {
  const response = await apiClient.get('/interviews/history')
  return response.data
}

export async function fetchInterviewDetail(interviewId) {
  const response = await apiClient.get(`/interviews/${interviewId}`)
  return response.data
}

export async function deleteMockInterview(interviewId) {
  const response = await apiClient.delete(`/interviews/${interviewId}`)
  return response.data
}

// Phase 6: AI Career Assistant & Guidance
export async function fetchCareerProfile() {
  const response = await apiClient.get('/career/profile')
  return response.data
}

export async function fetchCareerReadiness() {
  const response = await apiClient.get('/career/readiness')
  return response.data
}

export async function generateCareerRecommendations() {
  const response = await apiClient.post(
    '/career/recommendations/generate',
    {},
    { timeout: 60000 }
  )
  return response.data
}

export async function fetchCareerRecommendations() {
  const response = await apiClient.get('/career/recommendations')
  return response.data
}

export async function fetchCareerRecommendationDetail(recommendationId) {
  const response = await apiClient.get(
    `/career/recommendations/${recommendationId}`
  )
  return response.data
}

export async function createChatConversation(title = null) {
  const response = await apiClient.post('/career/chat/conversations', {
    title,
  })
  return response.data
}

export async function fetchChatConversations() {
  const response = await apiClient.get('/career/chat/conversations')
  return response.data
}

export async function fetchChatConversation(conversationId) {
  const response = await apiClient.get(
    `/career/chat/conversations/${conversationId}`
  )
  return response.data
}

export async function sendChatMessage(conversationId, content) {
  const response = await apiClient.post(
    `/career/chat/conversations/${conversationId}/messages`,
    { content },
    { timeout: 60000 }
  )
  return response.data
}

export async function deleteChatConversation(conversationId) {
  const response = await apiClient.delete(
    `/career/chat/conversations/${conversationId}`
  )
  return response.data
}

export async function generateCareerActionPlan() {
  const response = await apiClient.post(
    '/career/action-plans/generate',
    {},
    { timeout: 60000 }
  )
  return response.data
}

export async function fetchCareerActionPlans() {
  const response = await apiClient.get('/career/action-plans')
  return response.data
}

export async function fetchCareerActionPlan(planId) {
  const response = await apiClient.get(`/career/action-plans/${planId}`)
  return response.data
}

export async function toggleCareerActionItem(itemId, isCompleted) {
  const response = await apiClient.patch(`/career/action-items/${itemId}`, {
    is_completed: isCompleted,
  })
  return response.data
}

// Phase 11 Stage 2: Job Discovery
export async function discoverJobs(params = {}) {
  const query = {}
  if (params.q && String(params.q).trim()) query.q = String(params.q).trim()
  if (params.location && String(params.location).trim()) {
    query.location = String(params.location).trim()
  }
  if (params.workMode) query.work_mode = params.workMode
  if (params.jobType) query.job_type = params.jobType
  if (params.experienceLevel) query.experience_level = params.experienceLevel
  if (params.source) query.source = params.source
  if (params.limit !== undefined) query.limit = params.limit
  if (params.offset !== undefined) query.offset = params.offset

  const response = await apiClient.get('/jobs/discover', { params: query })
  return response.data
}

export async function fetchDiscoveredJobDetail(discoveredJobId) {
  const response = await apiClient.get(`/jobs/discover/${discoveredJobId}`)
  return response.data
}

export async function syncDiscoveredJobs() {
  const response = await apiClient.post(
    '/jobs/discover/sync',
    {},
    { timeout: 60000 }
  )
  return response.data
}

// Phase 11 Stage 1: Application Tracker
export async function createApplication(payload) {
  const response = await apiClient.post('/applications', payload)
  return response.data
}

export async function fetchApplications(params = {}) {
  const query = {}
  if (params.status) query.status = params.status
  if (params.q && String(params.q).trim()) query.q = String(params.q).trim()
  if (params.upcomingDays !== undefined && params.upcomingDays !== null && params.upcomingDays !== '') {
    query.upcoming_days = Number(params.upcomingDays)
  }
  if (params.sortBy) query.sort_by = params.sortBy
  if (params.sortOrder) query.sort_order = params.sortOrder

  const response = await apiClient.get('/applications', { params: query })
  return response.data
}

export async function fetchApplicationDetail(applicationId) {
  const response = await apiClient.get(`/applications/${applicationId}`)
  return response.data
}

export async function updateApplication(applicationId, payload) {
  const response = await apiClient.patch(`/applications/${applicationId}`, payload)
  return response.data
}

export async function deleteApplication(applicationId) {
  const response = await apiClient.delete(`/applications/${applicationId}`)
  return response.data
}

export async function fetchApplicationAnalytics() {
  const response = await apiClient.get('/applications/analytics')
  return response.data
}
