import { CalendarDays, HeartPulse, LogOut, Stethoscope } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

function AppShell() {
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const name = user.profile?.displayName || user.profile?.firstName || user.email
  const initials = name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  const destination = user.role === 'provider'
    ? '/app/schedule'
    : user.role === 'patient' ? '/app/appointments' : '/app/activity'

  return (
    <div className="app-frame">
      <header className="topbar">
        <Link className="brand" to="/app" aria-label="CareConnect home">
          <span className="brand-mark"><HeartPulse size={19} strokeWidth={2.2} /></span>
          <span>care<span>connect</span></span>
        </Link>
        <div className="topbar-right">
          <span className="secure-label"><span className="secure-dot" /> Care workspace</span>
          <div className="profile-chip"><span className="avatar">{initials}</span><span>{name}</span></div>
        </div>
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <div className="nav-caption">WORKSPACE</div>
          <Link className={`side-link ${pathname === '/app' ? 'is-active' : ''}`} to="/app"><CalendarDays size={17} /> Overview</Link>
          <Link className={`side-link ${pathname === destination ? 'is-active' : ''}`} to={destination}><Stethoscope size={17} /> {user.role === 'provider' ? 'My schedule' : user.role === 'patient' ? 'Appointments' : 'Clinic activity'}</Link>
          <div className="sidebar-bottom">
            <span className="clinic-symbol"><HeartPulse size={19} /></span>
            <span>CareConnect Ethiopia<small>Addis Ababa</small></span>
            <button className="sidebar-logout" type="button" onClick={signOut}>
              <LogOut size={16} /> Logout
            </button>
          </div>
        </aside>
        <main className="main-content"><Outlet /></main>
      </div>
    </div>
  )
}

export default AppShell