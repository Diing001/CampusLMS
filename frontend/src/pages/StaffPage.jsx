import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { Icon } from '../components/AppLayout'
import { useAuth } from '../auth/useAuth'

const emptyForm = { name: '', email: '', roleId: '', password: '' }
const courses = [
  { id: 'creative-arts', name: 'Creative Arts' },
  { id: 'fullstack-ai-web-development', name: 'Fullstack + AI Web Development' },
  { id: 'data-annotation', name: 'Data Annotation' },
  { id: 'data-analysis', name: 'Data Analysis' },
  { id: 'digital-marketing', name: 'Digital Marketing' },
]

function fetchStaff() {
  return api.get('/admin/staff')
}

function initials(name = '') {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

export default function StaffPage() {
  const { hasPermission } = useAuth()
  const [staff, setStaff] = useState([])
  const [roles, setRoles] = useState([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const isInstructorRole = roles.find((role) => role._id === form.roleId)?.name.toLowerCase() === 'instructor'

  async function loadStaff() {
    try {
      const { data } = await fetchStaff()
      setStaff(data.staff)
      setRoles(data.roles)
      setError('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    fetchStaff()
      .then(({ data }) => {
        if (active) {
          setStaff(data.staff)
          setRoles(data.roles)
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const filteredStaff = staff.filter((person) => {
    const matchesQuery = `${person.name} ${person.email} ${person.role?.name || ''}`.toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (statusFilter === 'all' || (statusFilter === 'active' ? person.isActive : !person.isActive))
  })

  function openCreate() {
    const defaultRole = roles.find((role) => role.name.toLowerCase() === 'student') || roles[0]
    setForm({ ...emptyForm, roleId: defaultRole?._id || '', courseId: '' })
    setModal({ mode: 'create' })
    setError('')
  }

  function openEdit(person) {
    setForm({ name: person.name, email: person.email, roleId: person.role?.id || '', password: '', isActive: person.isActive, courseId: person.courseId || '' })
    setModal({ mode: 'edit', person })
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (modal.mode === 'create') {
        await api.post('/admin/staff', form)
      } else {
        const updates = { name: form.name, email: form.email, roleId: form.roleId, isActive: form.isActive, courseId: form.courseId }
        if (form.password) updates.password = form.password
        await api.patch(`/admin/staff/${modal.person.id}`, updates)
      }
      setModal(null)
      setLoading(true)
      await loadStaff()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function deletePerson(person) {
    if (!window.confirm(`Remove ${person.name}'s account? This cannot be undone.`)) return
    try {
      await api.delete(`/admin/staff/${person.id}`)
      setLoading(true)
      await loadStaff()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  async function toggleActive(person) {
    try {
      await api.patch(`/admin/staff/${person.id}`, { isActive: !person.isActive })
      setLoading(true)
      await loadStaff()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  return (
    <div className="page-stack">
      <section className="page-intro"><div><span className="eyebrow">PEOPLE & ACCESS</span><h1>Campus accounts</h1><p>Manage student and staff accounts and the access they need.</p></div>{hasPermission('staff.create') && <button className="button button-primary" onClick={openCreate}><Icon name="plus" size={18} /> Add an account</button>}</section>
      {error && !modal && <div className="form-alert" role="alert">{error}</div>}
      <section className="panel table-panel">
        <div className="table-toolbar"><div className="table-title"><h2>All accounts</h2><span className="count-chip">{staff.length}</span></div><div className="table-controls"><label className="search-field"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search accounts" aria-label="Search accounts" /></label><select className="filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status"><option value="all">All status</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div></div>
        {loading ? <div className="table-message"><span className="spinner" /> Loading accounts</div> : filteredStaff.length === 0 ? <div className="empty-state"><div className="empty-mark"><Icon name="users" /></div><strong>{query ? 'No matching accounts' : 'No accounts yet'}</strong><span>{query ? 'Try another name, email or role.' : 'Add campus accounts and give each person the access they need.'}</span>{!query && hasPermission('staff.create') && <button className="button button-secondary" onClick={openCreate}><Icon name="plus" size={16} /> Add the first account</button>}</div> : (
          <div className="table-scroll"><table className="data-table"><thead><tr><th>ACCOUNT</th><th>ACCESS ROLE</th><th>ASSIGNED COURSE</th><th>STATUS</th><th>LAST SIGN IN</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filteredStaff.map((person, index) => <tr key={person.id}><td><div className="table-person"><div className={`person-avatar person-color-${index % 4}`}>{initials(person.name)}</div><div className="person-info"><strong>{person.name}</strong><span>{person.email}</span></div></div></td><td><span className="role-pill">{person.role?.name || 'Unassigned'}</span></td><td>{courses.find((course) => course.id === person.courseId)?.name || '—'}</td><td><span className={`status-pill ${person.isActive ? 'status-active' : 'status-inactive'}`}><span />{person.isActive ? 'Active' : 'Inactive'}</span></td><td className="last-login">{person.lastLoginAt ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(person.lastLoginAt)) : 'Never'}</td><td><div className="row-actions">{hasPermission('staff.update') && <button className="row-action" onClick={() => openEdit(person)}>Edit</button>}{hasPermission('staff.update') && <button className="row-action" onClick={() => toggleActive(person)}>{person.isActive ? 'Disable' : 'Enable'}</button>}{hasPermission('staff.delete') && <button className="row-action row-action-danger" onClick={() => deletePerson(person)}>Remove</button>}</div></td></tr>)}</tbody></table></div>
        )}
        {!loading && filteredStaff.length > 0 && <div className="table-footer">Showing <strong>{filteredStaff.length}</strong> of <strong>{staff.length}</strong> accounts</div>}
      </section>
      {modal &&       <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null) }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="staff-modal-title"><div className="modal-header"><div><span className="eyebrow">{modal.mode === 'create' ? 'NEW CAMPUS ACCOUNT' : 'ACCOUNT DETAILS'}</span><h2 id="staff-modal-title">{modal.mode === 'create' ? 'Add an account' : 'Edit account'}</h2></div><button className="icon-button" onClick={() => setModal(null)} aria-label="Close dialog"><Icon name="close" /></button></div><form onSubmit={handleSubmit}><div className="form-fields"><label>Full name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength="100" required placeholder="e.g. Jordan Miller" /></label><label>Email address<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required placeholder="name@campus.edu" /></label><label>Access role<select value={form.roleId} onChange={(event) => setForm({ ...form, roleId: event.target.value, courseId: '' })} required><option value="" disabled>Select a role</option>{roles.map((role) => <option key={role._id} value={role._id}>{role.name}</option>)}</select>{roles.length === 0 && <span className="field-note">Create a custom account role before adding an account.</span>}</label>{isInstructorRole && <label>Assigned course<select value={form.courseId || ''} onChange={(event) => setForm({ ...form, courseId: event.target.value })} required><option value="" disabled>Select a course</option>{courses.map((course) => { const assigned = staff.some((person) => person.courseId === course.id && person.id !== modal.person?.id); return <option key={course.id} value={course.id} disabled={assigned}>{course.name}{assigned ? ' (already assigned)' : ''}</option> })}</select><span className="field-note">Each course can have one instructor account.</span></label>}{modal.mode === 'create' ? <label>Temporary password<input type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength="10" maxLength="128" required placeholder="At least 10 characters" /><span className="field-note">Share this securely with the new account holder.</span></label> : <><label>New password <span className="optional-label">OPTIONAL</span><input type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength="10" maxLength="128" placeholder="Leave blank to keep current password" /></label><label className="checkbox-field"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} /><span>Account is active</span></label></>}</div>{error && <div className="form-alert" role="alert">{error}</div>}<div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" disabled={saving || !roles.length}>{saving ? 'Saving…' : modal.mode === 'create' ? 'Create account' : 'Save changes'}</button></div></form></section></div>}
    </div>
  )
}
