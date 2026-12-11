import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'
import AppLayout from './components/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import RolesPage from './pages/RolesPage'
import StaffPage from './pages/StaffPage'
import { StudentSectionPage } from './pages/StudentPages'
import AssistantPage from './pages/AssistantPage'
import { FeeArrearsPage, FeeLedgerPage } from './pages/FeesPages'
import ChangePasswordPage from './pages/ChangePasswordPage'
import DiscussionPage from './pages/DiscussionPage'
import AttendancePage from './pages/AttendancePage'
import RegisterPage from './pages/RegisterPage'

function AppRoutes() {
  const { user } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={user?.role?.name?.toLowerCase() === 'bursar' ? <Navigate to="/fee-ledger" replace /> : <DashboardPage />} />
          <Route path="staff" element={<StaffPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path="courses" element={<StudentSectionPage page="courses" />} />
          <Route path="courses/:courseId" element={<StudentSectionPage page="syllabus" />} />
          <Route path="assignments" element={<StudentSectionPage page="assignments" />} />
          <Route path="schedule" element={<StudentSectionPage page="schedule" />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="discussions" element={<DiscussionPage />} />
          <Route path="grades" element={<StudentSectionPage page="grades" />} />
          <Route path="resources" element={<StudentSectionPage page="resources" />} />
          <Route path="fees" element={<FeeArrearsPage />} />
          <Route path="fee-ledger" element={<FeeLedgerPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return <AuthProvider><AppRoutes /></AuthProvider>
}