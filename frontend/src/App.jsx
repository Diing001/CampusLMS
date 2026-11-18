import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import AppLayout from './components/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import RolesPage from './pages/RolesPage'
import StaffPage from './pages/StaffPage'
import { StudentSectionPage } from './pages/StudentPages'
import AssistantPage from './pages/AssistantPage'
import GoogleAuthCallbackPage from './pages/GoogleAuthCallbackPage'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<LoginPage />} />
        <Route path="/auth/google/callback" element={<GoogleAuthCallbackPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="staff" element={<StaffPage />} />
            <Route path="roles" element={<RolesPage />} />
            <Route path="courses" element={<StudentSectionPage page="courses" />} />
            <Route path="courses/:courseId" element={<StudentSectionPage page="syllabus" />} />
            <Route path="assignments" element={<StudentSectionPage page="assignments" />} />
            <Route path="schedule" element={<StudentSectionPage page="schedule" />} />
            <Route path="grades" element={<StudentSectionPage page="grades" />} />
            <Route path="resources" element={<StudentSectionPage page="resources" />} />
            <Route path="assistant" element={<AssistantPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}