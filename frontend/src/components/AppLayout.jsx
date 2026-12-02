import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../auth/useAuth'

const navigation = [
  { label: 'Overview', path: '/', icon: 'grid', permission: 'dashboard.view' },
  { label: 'Fee ledger', path: '/fee-ledger', icon: 'fees', permission: 'fees.view' },
  { label: 'Accounts', path: '/staff', icon: 'users', permission: 'staff.view' },
  { label: 'Roles & access', path: '/roles', icon: 'shield', permission: 'roles.view' },
]

const studentNavigation = [
  { label: 'Dashboard', path: '/', icon: 'grid' },
  { label: 'My Courses', path: '/courses', icon: 'book' },
  { label: 'Assignments', path: '/assignments', icon: 'clipboard' },
  { label: 'Schedule', path: '/schedule', icon: 'calendar' },
  { label: 'Attendance', path: '/attendance', icon: 'attendance', instructorOnly: true },
  { label: 'Discussion Group', path: '/discussions', icon: 'discussion', studentOnly: true },
  { label: 'Grades', path: '/grades', icon: 'chart' },
  { label: 'Resources', path: '/resources', icon: 'folder' },
  { label: 'Fee arrears', path: '/fees', icon: 'fees' },
  { label: 'Inua AI', path: '/assistant', icon: 'sparkles' },
  { label: 'Change password', path: '/change-password', icon: 'shield' },
]

const passwordNavigation = { label: 'Change password', path: '/change-password', icon: 'shield' }

function Icon({ name, size = 20 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 5.5v16M8 7h8M8 11h7" /></>,
    clipboard: <><rect x="5" y="5" width="14" height="16" rx="2" /><path d="M9 5V3h6v2M8 10h8M8 14h8M8 18h5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    chart: <><path d="M4 19V5M4 19h17M8 15l4-4 3 2 5-6" /></>,
    folder: <><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M3 10h18" /></>,
    sparkles: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z" /></>,
    discussion: <><path d="M21 15a3 3 0 0 1-3 3H8l-5 3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z" /><path d="M8 8h8M8 12h5" /></>,
    attendance: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 9h18M8 13l2 2 5-5" /></>,
    fees: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /><path d="M16 13v4M14 15h4" /></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

export { Icon }

export default function AppLayout() {
  const { user, logout, hasPermission } = useAuth()
  const roleName = user?.role?.name?.toLowerCase()
  const isLearningRole = ['student', 'instructor'].includes(roleName)
  const visibleNavigation = isLearningRole
    ? studentNavigation.filter((item) =>
      (item.path !== '/fees' || roleName === 'student') &&
      (!item.studentOnly || roleName === 'student') &&
      (!item.instructorOnly || roleName === 'instructor'))
    : [...navigation.filter((item) => hasPermission(item.permission)), passwordNavigation]
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const title = visibleNavigation.find((item) => item.path === location.pathname)?.label || 'Campus workspace'
  const initials = user?.name?.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <img className="brand-mark" src="/inua-j-favicon.svg" alt="" />
          <div><strong>Inua Jamii Campus</strong><span>LEARNING MANAGEMENT</span></div>
          <button className="icon-button mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><Icon name="close" /></button>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {visibleNavigation.map((item, index) => (
            <NavLink key={item.path} to={item.path} end={item.path === '/'} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
              {isLearningRole && <span className="student-nav-number">{index + 1}</span>}
              <Icon name={item.icon} /><span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="secure-note"><span className="secure-dot" /><span>Secure workspace<br /><small>Role-based access enabled</small></span></div>
          <button className="nav-link signout-link" onClick={handleLogout}><Icon name="logout" /><span>Sign out</span></button>
          <div className="sidebar-version">INUA JAMII CAMPUS <span>·</span> LEARNING SYSTEM</div>
        </div>
      </aside>
      {menuOpen && <button className="mobile-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
      <main className="main-shell">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Icon name="menu" /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{title}</strong></div>
          <div className="topbar-user">
            <div className="topbar-user-copy"><strong>{user?.name}</strong><span>{user?.role?.name}</span></div>
            <div className="avatar">{initials || 'A'}</div>
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  )
}
