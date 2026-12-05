import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './hooks/useAuth'
import AppShell from './components/layout/AppShell'
import AuthPage from './pages/auth/AuthPage'
import AdminDashboard from './pages/admin/AdminDashboard'
import PatientDashboard from './pages/patient/PatientDashboard'
import ProviderDashboard from './pages/provider/ProviderDashboard'
import './App.css'

function AuthenticatedRoute({ children }) {
  const { loading, user } = useAuth()
  if (loading) return <div className="screen-state">Loading your workspace...</div>
  return user ? children : <Navigate to="/sign-in" replace />
}

function GuestRoute({ children }) {
  const { loading, user } = useAuth()
  if (loading) return <div className="screen-state">Loading your workspace...</div>
  return user ? <Navigate to="/app" replace /> : children
}

function RoleRoute({ allowedRoles, children }) {
  const { user } = useAuth()
  return allowedRoles.includes(user.role) ? children : <Navigate to="/app" replace />
}

function Dashboard() {
  const { user } = useAuth()
  if (user.role === 'provider') return <ProviderDashboard />
  if (user.role === 'admin' || user.role === 'staff') return <AdminDashboard />
  return <PatientDashboard />
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/sign-in" element={<GuestRoute><AuthPage mode="login" /></GuestRoute>} />
          <Route path="/register" element={<GuestRoute><AuthPage mode="register" /></GuestRoute>} />
          <Route path="/" element={<Navigate to="/app" replace />} />
          <Route element={<AuthenticatedRoute><AppShell /></AuthenticatedRoute>}>
            <Route path="/app" element={<Dashboard />} />
            <Route path="/app/appointments" element={<RoleRoute allowedRoles={['patient']}><PatientDashboard view="appointments" /></RoleRoute>} />
            <Route path="/app/schedule" element={<RoleRoute allowedRoles={['provider']}><ProviderDashboard view="schedule" /></RoleRoute>} />
            <Route path="/app/activity" element={<RoleRoute allowedRoles={['admin', 'staff']}><AdminDashboard view="activity" /></RoleRoute>} />
          </Route>
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
