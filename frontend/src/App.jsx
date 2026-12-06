import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { PublicOnlyRoute } from './components/PublicOnlyRoute'
import { AuthProvider } from './context/AuthContext'
import { CareerActionPlan } from './pages/CareerActionPlan'
import { CareerChat } from './pages/CareerChat'
import { CareerOverview } from './pages/CareerOverview'
import { CareerRecommendations } from './pages/CareerRecommendations'
import { Dashboard } from './pages/Dashboard'
import { Home } from './pages/Home'
import { JobMatcher } from './pages/JobMatcher'
import { LearningRoadmap } from './pages/LearningRoadmap'
import { Login } from './pages/Login'
import { MockInterviewLive } from './pages/MockInterviewLive'
import { MockInterviewReport } from './pages/MockInterviewReport'
import { MockInterviewSetup } from './pages/MockInterviewSetup'
import { Register } from './pages/Register'
import { ResumeAnalyzer } from './pages/ResumeAnalyzer'
import { SkillGapAnalyzer } from './pages/SkillGapAnalyzer'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <Register />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/resume-analysis"
            element={
              <ProtectedRoute>
                <ResumeAnalyzer />
              </ProtectedRoute>
            }
          />
          <Route
            path="/job-matching"
            element={
              <ProtectedRoute>
                <JobMatcher />
              </ProtectedRoute>
            }
          />
          <Route
            path="/skill-gap"
            element={
              <ProtectedRoute>
                <SkillGapAnalyzer />
              </ProtectedRoute>
            }
          />
          <Route
            path="/learning-roadmap"
            element={
              <ProtectedRoute>
                <LearningRoadmap />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mock-interviews"
            element={
              <ProtectedRoute>
                <MockInterviewSetup />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mock-interviews/:interviewId/live"
            element={
              <ProtectedRoute>
                <MockInterviewLive />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mock-interviews/:interviewId/report"
            element={
              <ProtectedRoute>
                <MockInterviewReport />
              </ProtectedRoute>
            }
          />
          <Route
            path="/career-assistant"
            element={
              <ProtectedRoute>
                <CareerOverview />
              </ProtectedRoute>
            }
          />
          <Route
            path="/career-assistant/chat"
            element={
              <ProtectedRoute>
                <CareerChat />
              </ProtectedRoute>
            }
          />
          <Route
            path="/career-assistant/recommendations"
            element={
              <ProtectedRoute>
                <CareerRecommendations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/career-assistant/action-plan"
            element={
              <ProtectedRoute>
                <CareerActionPlan />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
