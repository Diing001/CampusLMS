import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import api, { getErrorMessage } from '../api/client'

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetMode, setResetMode] = useState(false)
  const [resetCodeSent, setResetCodeSent] = useState(false)
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetMessage, setResetMessage] = useState('')

  if (loading) return <div className="loading-screen"><span className="spinner" /> Loading your workspace</div>
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login({ email, password })
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  function openReset(event) {
    event.preventDefault()
    setResetMode(true)
    setResetCodeSent(false)
    setResetMessage('')
    setError('')
  }

  async function handleResetRequest(event) {
    event.preventDefault()
    setError('')
    setResetMessage('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/auth/forgot-password', { email })
      setResetCodeSent(true)
      setResetMessage(data.message)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResetSubmit(event) {
    event.preventDefault()
    setError('')
    setResetMessage('')
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      const { data } = await api.post('/auth/reset-password', { email, code: resetCode, newPassword })
      setResetMessage(data.message)
      setResetMode(false)
      setResetCodeSent(false)
      setResetCode('')
      setPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  function closeReset() {
    setResetMode(false)
    setResetCodeSent(false)
    setResetCode('')
    setNewPassword('')
    setConfirmPassword('')
    setError('')
    setResetMessage('')
  }

  return (
    <main className="login-page">
      <section className="login-showcase">
        <div className="login-brand"><img className="brand-mark-image" src="/inua-j-favicon.svg" alt="" /><strong>Inua Jamii Campus</strong></div>
        <div className="showcase-content">
          <span className="eyebrow light-eyebrow"><span /> LEARNING, IN SYNC</span>
          <h1>Everything your campus needs.<br /><em>One clear view.</em></h1>
          <p>One learning space for students and the campus teams that support them.</p>
        </div>
        <div className="showcase-footer"><span>BUILT FOR BETTER CAMPUS MANAGEMENT</span><span>01 — 03</span></div>
        <div className="showcase-orbit orbit-one" /><div className="showcase-orbit orbit-two" />
      </section>
      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="mobile-login-brand"><img className="brand-mark-image" src="/inua-j-favicon.svg" alt="" /><strong>Inua Jamii Campus</strong></div>
          <div className="login-heading">
            <span className="eyebrow">CAMPUS ACCOUNT</span>
            <h2>Welcome back</h2>
            <p>Sign in with the account details provided by your campus administrator.</p>
          </div>
          {resetMode ? (
            <form className="login-form" onSubmit={resetCodeSent ? handleResetSubmit : handleResetRequest}>
              <label htmlFor="reset-email">Email address</label>
              <input id="reset-email" type="email" autoComplete="username" placeholder="you@campus.edu" value={email} onChange={(event) => setEmail(event.target.value)} required />
              {resetCodeSent && (
                <>
                  <label htmlFor="reset-code">6-digit reset code</label>
                  <input id="reset-code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" placeholder="Enter reset code" value={resetCode} onChange={(event) => setResetCode(event.target.value)} required />
                  <label htmlFor="new-password">New password</label>
                  <input id="new-password" type="password" autoComplete="new-password" minLength="10" maxLength="128" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
                  <label htmlFor="confirm-password">Confirm new password</label>
                  <input id="confirm-password" type="password" autoComplete="new-password" minLength="10" maxLength="128" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
                </>
              )}
              {error && <div className="form-alert" role="alert">{error}</div>}
              {resetMessage && <div className="fee-success" role="status">{resetMessage}</div>}
              <button className="button button-primary login-submit" type="submit" disabled={submitting || (resetCodeSent && resetCode.length !== 6)}>
                {submitting ? 'Please wait…' : resetCodeSent ? 'Reset password' : 'Send reset code'}<span aria-hidden="true">→</span>
              </button>
              <button className="forgot-password-link" type="button" onClick={closeReset}>Back to sign in</button>
            </form>
          ) : (
          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="username" placeholder="you@campus.edu" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <div className="password-label"><label htmlFor="password">Password</label><button className="forgot-password-link" type="button" onClick={openReset}>Forgot password?</button></div>
            <input id="password" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            {error && <div className="form-alert" role="alert">{error}</div>}
            {resetMessage && <div className="fee-success" role="status">{resetMessage}</div>}
            <button className="button button-primary login-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}<span aria-hidden="true">→</span></button>
          </form>
          )}
          <div className="login-security"><span className="security-lock">◇</span><span>Your sign-in is protected with secure, role-based access.</span></div>
        </div>
        <div className="login-copyright">© {new Date().getFullYear()} Inua Jamii Campus <span>·</span> LEARNING SYSTEM</div>
      </section>
    </main>
  )
}
