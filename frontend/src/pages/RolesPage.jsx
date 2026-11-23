import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { Icon } from '../components/AppLayout'
import { useAuth } from '../auth/useAuth'

const blankRole = { name: '', description: '', permissions: [] }

function fetchRoles() {
  return api.get('/admin/roles')
}

export default function RolesPage() {
  const { hasPermission } = useAuth()
  const [roles, setRoles] = useState([])
  const [permissions, setPermissions] = useState([])
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(blankRole)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  async function loadRoles() {
    try {
      const { data } = await fetchRoles()
      setRoles(data.roles)
      setPermissions(data.permissions)
      setError('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    fetchRoles()
      .then(({ data }) => {
        if (active) {
          setRoles(data.roles)
          setPermissions(data.permissions)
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

  function openCreate() {
    setForm(blankRole)
    setModal({ mode: 'create' })
    setError('')
  }

  function openEdit(role) {
    setForm({ name: role.name, description: role.description || '', permissions: role.permissions })
    setModal({ mode: 'edit', role })
    setError('')
  }

  function togglePermission(key) {
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(key)
        ? current.permissions.filter((permission) => permission !== key)
        : [...current.permissions, key],
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (modal.mode === 'create') await api.post('/admin/roles', form)
      else await api.patch(`/admin/roles/${modal.role._id}`, form)
      setModal(null)
      setLoading(true)
      await loadRoles()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function deleteRole(role) {
    if (!window.confirm(`Delete the ${role.name} role? This cannot be undone.`)) return
    try {
      await api.delete(`/admin/roles/${role._id}`)
      setLoading(true)
      await loadRoles()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  const permissionGroups = permissions.reduce((groups, permission) => {
    groups[permission.group] = [...(groups[permission.group] || []), permission]
    return groups
  }, {})

  return (
    <div className="page-stack">
      <section className="page-intro"><div><span className="eyebrow">SECURITY & GOVERNANCE</span><h1>Roles & access</h1><p>Shape access around responsibilities, and give every team the right tools.</p></div>{hasPermission('roles.create') && <button className="button button-primary" onClick={openCreate}><Icon name="plus" size={18} /> Create a role</button>}</section>
      <div className="role-info-banner"><span className="role-info-icon"><Icon name="shield" /></span><div><strong>Access that works the way you do</strong><span>Each role is a clear set of permissions. Assign roles to campus accounts to keep the right information in the right hands.</span></div></div>
      {error && !modal && <div className="form-alert" role="alert">{error}</div>}
      {loading ? <div className="panel table-message"><span className="spinner" /> Loading roles and permissions</div> : roles.length === 0 ? <div className="panel empty-state"><div className="empty-mark"><Icon name="shield" /></div><strong>No roles to show</strong><span>Refresh the page or contact your administrator.</span></div> : <section className="role-grid">{roles.map((role, index) => <article className={`role-card ${role.isSystem ? 'role-card-system' : ''}`} key={role._id}><div className="role-card-top"><div className={`role-card-icon role-card-icon-${index % 3}`}><Icon name={role.isSystem ? 'shield' : 'users'} /></div><div className="role-card-actions">{role.isSystem ? <span className="system-tag">SYSTEM</span> : <><button className="icon-button" onClick={() => openEdit(role)} aria-label={`Edit ${role.name} role`}><span className="edit-glyph">✎</span></button>{hasPermission('roles.delete') && <button className="icon-button icon-danger" onClick={() => deleteRole(role)} aria-label={`Delete ${role.name} role`}><span>×</span></button>}</>}</div></div><h2>{role.name}</h2><p className="role-description">{role.description || 'No description provided.'}</p><div className="role-card-divider" /><div className="role-card-meta"><span>ACCOUNTS ASSIGNED</span><strong>{role.staffCount}</strong></div><div className="permission-preview"><span>PERMISSIONS</span>{role.permissions.includes('*') ? <span className="permission-chip permission-all">All access</span> : <div className="permission-chips">{role.permissions.length ? role.permissions.slice(0, 3).map((permission) => <span className="permission-chip" key={permission}>{permissions.find((item) => item.key === permission)?.label || permission}</span>) : <span className="no-permissions">No permissions assigned</span>}{role.permissions.length > 3 && <span className="permission-more">+{role.permissions.length - 3} more</span>}</div>}</div>{!role.isSystem && <button className="role-edit-link" onClick={() => openEdit(role)}>Manage permissions <span>→</span></button>}</article>)}</section>}
      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null) }}><section className="modal-card role-modal" role="dialog" aria-modal="true" aria-labelledby="role-modal-title"><div className="modal-header"><div><span className="eyebrow">{modal.mode === 'create' ? 'ROLE CONFIGURATION' : 'UPDATE ACCESS'}</span><h2 id="role-modal-title">{modal.mode === 'create' ? 'Create a role' : 'Edit role'}</h2></div><button className="icon-button" onClick={() => setModal(null)} aria-label="Close dialog"><Icon name="close" /></button></div><form onSubmit={handleSubmit}><div className="form-fields role-form-fields"><label>Role name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength="60" required placeholder="e.g. Registrar" /></label><label>Description <span className="optional-label">OPTIONAL</span><input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength="240" placeholder="What is this role responsible for?" /></label></div><div className="permission-picker"><div className="permission-picker-heading"><div><strong>Choose permissions</strong><span>Give this role access to just what it needs.</span></div><span className="count-chip">{form.permissions.length} selected</span></div>{Object.entries(permissionGroups).map(([group, groupPermissions]) => <div className="permission-group" key={group}><span className="permission-group-label">{group}</span>{groupPermissions.map((permission) => <label className="permission-option" key={permission.key}><input type="checkbox" checked={form.permissions.includes(permission.key)} onChange={() => togglePermission(permission.key)} /><span className="custom-checkbox">✓</span><span>{permission.label}</span></label>)}</div>)}</div>{error && <div className="form-alert" role="alert">{error}</div>}<div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : modal.mode === 'create' ? 'Create role' : 'Save changes'}</button></div></form></section></div>}
    </div>
  )
}
