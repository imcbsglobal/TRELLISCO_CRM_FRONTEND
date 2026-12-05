import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import LandingPage from './components/LandingPage'
import LoginPage from './components/loginpage/LoginPage'
import { getSession } from './components/loginpage/crmAuth'
import CeoDashboard from './ceo_section/CeoDashboard'
import SuserPage from './suser/SuserPage'
import GlobalLoader from './components/loder/GlobalLoader'

// /login: the company user sign-in. Already signed in? Go straight to the dashboard.
function UserLogin() {
  const navigate = useNavigate()
  if (getSession()) return <Navigate to="/dashboard" replace />
  return <LoginPage onLoginSuccess={() => navigate('/dashboard', { replace: true })} />
}

function App() {
  return (
    <>
    {/* Logo loader on every page: shows while a page opens and loads its data */}
    <GlobalLoader />
    <Routes>
      <Route path="/" element={<LandingPage />} />

      {/* Company users sign in here. The landing page links to it. */}
      <Route path="/login" element={<UserLogin />} />

      {/* Organization dashboard (all /dashboard/... pages). It sends signed-out visitors back to /login itself. */}
      <Route path="/dashboard/*" element={<CeoDashboard />} />

      {/* Super admin: not linked from the landing page, open it by typing /suser */}
      <Route path="/suser" element={<SuserPage />} />

      {/* Add your other routes here */}

      {/* Unknown URLs go back to the landing page (keep this last) */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}

export default App