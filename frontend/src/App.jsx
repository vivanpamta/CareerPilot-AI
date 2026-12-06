import { Suspense, lazy } from 'react'
import { Loader2 } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { PublicOnlyRoute } from './components/PublicOnlyRoute'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'

const Home = lazy(() =>
  import('./pages/Home').then((m) => ({ default: m.Home }))
)
const Login = lazy(() =>
  import('./pages/Login').then((m) => ({ default: m.Login }))
)
const Register = lazy(() =>
  import('./pages/Register').then((m) => ({ default: m.Register }))
)
const Dashboard = lazy(() =>
  import('./pages/Dashboard').then((m) => ({ default: m.Dashboard }))
)
const ResumeAnalyzer = lazy(() =>
  import('./pages/ResumeAnalyzer').then((m) => ({ default: m.ResumeAnalyzer }))
)
const JobMatcher = lazy(() =>
  import('./pages/JobMatcher').then((m) => ({ default: m.JobMatcher }))
)
const JobDiscovery = lazy(() =>
  import('./pages/JobDiscovery').then((m) => ({ default: m.JobDiscovery }))
)
const ApplicationTracker = lazy(() =>
  import('./pages/ApplicationTracker').then((m) => ({
    default: m.ApplicationTracker,
  }))
)
const ApplicationDetail = lazy(() =>
  import('./pages/ApplicationDetail').then((m) => ({
    default: m.ApplicationDetail,
  }))
)
const SkillGapAnalyzer = lazy(() =>
  import('./pages/SkillGapAnalyzer').then((m) => ({
    default: m.SkillGapAnalyzer,
  }))
)
const LearningRoadmap = lazy(() =>
  import('./pages/LearningRoadmap').then((m) => ({
    default: m.LearningRoadmap,
  }))
)
const MockInterviewSetup = lazy(() =>
  import('./pages/MockInterviewSetup').then((m) => ({
    default: m.MockInterviewSetup,
  }))
)
const MockInterviewLive = lazy(() =>
  import('./pages/MockInterviewLive').then((m) => ({
    default: m.MockInterviewLive,
  }))
)
const MockInterviewReport = lazy(() =>
  import('./pages/MockInterviewReport').then((m) => ({
    default: m.MockInterviewReport,
  }))
)
const CareerOverview = lazy(() =>
  import('./pages/CareerOverview').then((m) => ({ default: m.CareerOverview }))
)
const CareerChat = lazy(() =>
  import('./pages/CareerChat').then((m) => ({ default: m.CareerChat }))
)
const CareerRecommendations = lazy(() =>
  import('./pages/CareerRecommendations').then((m) => ({
    default: m.CareerRecommendations,
  }))
)
const CareerActionPlan = lazy(() =>
  import('./pages/CareerActionPlan').then((m) => ({
    default: m.CareerActionPlan,
  }))
)

function RouteLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
      <div className="cp-card flex items-center gap-3 px-5 py-3.5 text-sm font-medium">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-500 dark:text-indigo-400" />
        <span>Loading workspace...</span>
      </div>
    </div>
  )
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
        <Suspense fallback={<RouteLoader />}>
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
              path="/jobs/discover"
              element={
                <ProtectedRoute>
                  <JobDiscovery />
                </ProtectedRoute>
              }
            />
            <Route
              path="/applications"
              element={
                <ProtectedRoute>
                  <ApplicationTracker />
                </ProtectedRoute>
              }
            />
            <Route
              path="/applications/:applicationId"
              element={
                <ProtectedRoute>
                  <ApplicationDetail />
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
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  )
}

export default App
