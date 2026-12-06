import axios from 'axios'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8001'

export const TOKEN_STORAGE_KEY = 'careerpilot_access_token'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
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
