import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { getErrorMessage } from '../api/client'
import { Icon } from '../components/AppLayout'
import { useAuth } from '../auth/AuthContext'
import { InstructorDashboardPage, StudentDashboardPage } from './StudentPages'

function formatDate(value) {
  if (!value) return 'Never signed in'
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

export default function DashboardPage() {
  const { user, hasPermission } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const roleName = user?.role?.name?.toLowerCase()
  const isStudent = roleName === 'student'
  const isInstructor = roleName === 'instructor'

  useEffect(() => {
    if (!hasPermission('dashboard.view')) return
    api.get('/admin/dashboard')
      .then(({ data: result }) => setData(result))
      .catch((requestError) => setError(getErrorMessage(requestError)))
  }, [hasPermission])

  if (isStudent) {
    return <StudentDashboardPage name={user.name} />
  }
  if (isInstructor) {
    return <InstructorDashboardPage name={user.name} courseId={user.courseId} />
  }
  if (!hasPermission('dashboard.view')) {
    return <section className="panel empty-state"><div className="empty-mark"><Icon name="grid" /></div><strong>Your learning dashboard is coming soon</strong><span>Your account is ready. Learning dashboard features will appear here once they are set up.</span></section>
  }

  return (
    <div className="page-stack">
      <section className="welcome-banner">
        <div className="welcome-copy">
          <span className="eyebrow light-eyebrow"><span /> CAMPUS WORKSPACE</span>
          <h1>A better day starts<br />with a clear view.</h1>
          <p>Your campus operations, people and access — together in one place.</p>
        </div>
        <div className="welcome-art" aria-hidden="true"><div className="art-ring ring-a" /><div className="art-ring ring-b" /><div className="art-spark">✳</div><div className="art-card"><span>ACCESS</span><strong>Managed</strong><i>● Active</i></div></div>
      </section>

      <div className="section-heading">
        <div><span className="eyebrow">AT A GLANCE</span><h2>Your campus today</h2></div>
        <span className="today-date">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</span>
      </div>

      {error && <div className="form-alert" role="alert">{error}</div>}
      <section className="stats-grid" aria-label="Campus summary">
        <article className="stat-card"><div className="stat-top"><span className="stat-icon stat-violet"><Icon name="users" /></span><span className="stat-tag">PEOPLE</span></div><div className="stat-value">{data?.stats.staffCount ?? '—'}</div><div className="stat-label">Campus accounts</div><div className="stat-foot"><span className="stat-dot" /> All accounts in your workspace</div></article>
        <article className="stat-card"><div className="stat-top"><span className="stat-icon stat-green"><span className="status-check">✓</span></span><span className="stat-tag">ACCESS</span></div><div className="stat-value">{data?.stats.activeStaffCount ?? '—'}</div><div className="stat-label">Active accounts</div><div className="stat-foot"><span className="stat-dot" /> Accounts with access enabled</div></article>
        <article className="stat-card"><div className="stat-top"><span className="stat-icon stat-amber"><Icon name="shield" /></span><span className="stat-tag">SECURITY</span></div><div className="stat-value">{data?.stats.roleCount ?? '—'}</div><div className="stat-label">Access roles</div><div className="stat-foot"><span className="stat-dot" /> Purpose-built permission sets</div></article>
      </section>

      <section className="dashboard-lower">
        <div className="panel recent-panel">
          <div className="panel-heading"><div><span className="eyebrow">YOUR PEOPLE</span><h3>Recently added</h3></div><Link className="text-link" to="/staff">View all <Icon name="arrow" size={16} /></Link></div>
          {data?.recentStaff?.length ? <div className="recent-list">{data.recentStaff.map((person, index) => <div className="recent-row" key={person.id}><div className={`person-avatar person-color-${index % 4}`}>{person.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div><div className="person-info"><strong>{person.name}</strong><span>{person.email}</span></div><span className="role-pill">{person.role?.name || 'Unassigned'}</span><span className="person-date">{formatDate(person.createdAt)}</span></div>)}</div> : <div className="empty-state compact-empty"><div className="empty-mark">＋</div><strong>{data ? 'Your campus community is ready to grow' : 'Loading accounts'}</strong><span>{data ? 'Add your first campus account to get started.' : 'Fetching the latest campus activity.'}</span></div>}
          {data?.recentStaff?.length === 0 && <Link className="button button-secondary empty-action" to="/staff">Add an account <span>→</span></Link>}
        </div>
        <aside className="panel quick-panel">
          <span className="eyebrow">QUICK ACTIONS</span><h3>Keep things moving</h3><p>Set up the people and access that make your campus run smoothly.</p>
          <Link className="quick-action" to="/staff"><span className="quick-icon"><Icon name="users" /></span><span><strong>Add an account</strong><small>Give someone the right access</small></span><Icon name="arrow" size={17} /></Link>
          <Link className="quick-action" to="/roles"><span className="quick-icon quick-icon-gold"><Icon name="shield" /></span><span><strong>Create an access role</strong><small>Define what teams can manage</small></span><Icon name="arrow" size={17} /></Link>
        </aside>
      </section>
    </div>
  )
}
