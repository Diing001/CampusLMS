import { useState } from 'react'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../auth/useAuth'

export default function ChangePasswordPage() {
  const { changePassword } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.')
      return
    }

    setSaving(true)
    try {
      const result = await changePassword({ currentPassword, newPassword })
      setMessage(result.message)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-stack">
      <section className="page-intro">
        <div><span className="eyebrow">ACCOUNT SECURITY</span><h1>Change password</h1><p>Update the password provided by your campus administrator.</p></div>
      </section>
      <section className="panel">
        <form className="form-fields password-change-form" onSubmit={handleSubmit}>
          <label>Current password
            <input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
          </label>
          <label>New password
            <input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength="10" maxLength="128" required />
            <span className="field-note">Use between 10 and 128 characters.</span>
          </label>
          <label>Confirm new password
            <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength="10" maxLength="128" required />
          </label>
          {error && <div className="form-alert" role="alert">{error}</div>}
          {message && <div className="fee-success" role="status">{message}</div>}
          <div className="learning-editor-actions">
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Updating…' : 'Update password'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
