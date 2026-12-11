import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import api, { getErrorMessage } from '../api/client'

export default function LoginPage() {
  const { user, loading, login, verifyEmailOtp } = useAuth()
  const navigate = useNavigate()
  const [emailOtpChallengeId, setEmailOtpChallengeId] = useState(
    () => new URLSearchParams(window.location.search).get('challengeId') || '',
  )
  const [emailOtpCode, setEmailOtpCode] = useState('')
  const [emailOtpAddress, setEmailOtpAddress] = useState('')
  const [ssoError] = useState(() => new URLSearchParams(window.location.search).get('ssoError') || '')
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

  useEffect(() => {
    if (window.location.search) navigate('/login', { replace: true })
  }, [navigate])

  if (loading) return <div className="loading-screen"><span className="spinner" /> Loading your workspace</div>
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const result = await login({ email, password })
      if (result.otpRequired) {
        setEmailOtpChallengeId(result.challengeId)
        setEmailOtpAddress(result.email)
        setEmailOtpCode('')
        setPassword('')
        setResetMessage(`A sign-in code was sent to ${result.email}.`)
        return
      }
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleEmailOtpResend(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/auth/resend-email-otp', { challengeId: emailOtpChallengeId })
      setEmailOtpChallengeId(data.challengeId)
      setEmailOtpAddress(data.email)
      setEmailOtpCode('')
      setResetMessage(`A new sign-in code was sent to ${data.email}.`)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleEmailOtpSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await verifyEmailOtp(emailOtpChallengeId, emailOtpCode)
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  function cancelEmailOtp() {
    setEmailOtpChallengeId('')
    setEmailOtpCode('')
    setEmailOtpAddress('')
    setResetMessage('')
    setError('')
  }

  function getSsoErrorMessage() {
    const messages = {
      google_auth_unavailable: 'Google sign-in is not configured. Contact your campus administrator.',
      google_auth_failed: 'Google sign-in could not be completed. Please try again.',
      google_email_unverified: 'Your Google account must have a verified email address.',
      google_account_not_found: 'No active campus account is registered with that Google email.',
      email_otp_delivery_failed: 'Google sign-in succeeded, but the email code could not be sent. Check the email delivery settings.',
      email_otp_rate_limited: 'A sign-in code was recently sent. Wait one minute and try Google sign-in again.',
    }
    return messages[ssoError] || ''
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
        <div className="login-brand"><img className="brand-mark" src="/inua-j-favicon.svg" alt="" /><strong>Inua Jamii Campus</strong></div>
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
          <div className="mobile-login-brand"><img className="brand-mark" src="/inua-j-favicon.svg" alt="" /><strong>Inua Jamii Campus</strong></div>
          <div className="login-heading">
            <span className="eyebrow">CAMPUS ACCOUNT</span>
            <h2>Welcome back</h2>
            <p>Sign in with your campus account.</p>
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
          ) : emailOtpChallengeId ? (
            <form className="login-form" onSubmit={handleEmailOtpSubmit}>
              <p className="otp-instructions">
                Enter the 6-digit code sent to {emailOtpAddress || 'your account email address'}.
              </p>
              <label htmlFor="email-otp-code">Email sign-in code</label>
              <input id="email-otp-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" placeholder="Enter sign-in code" value={emailOtpCode} onChange={(event) => setEmailOtpCode(event.target.value)} required />
              {error && <div className="form-alert" role="alert">{error}</div>}
              {resetMessage && <div className="fee-success" role="status">{resetMessage}</div>}
              <button className="button button-primary login-submit" type="submit" disabled={submitting || emailOtpCode.length !== 6}>
                {submitting ? 'Verifying…' : 'Verify and sign in'}<span aria-hidden="true">→</span>
              </button>
              <button className="forgot-password-link" type="button" onClick={handleEmailOtpResend} disabled={submitting}>Resend code</button>
              <button className="forgot-password-link" type="button" onClick={cancelEmailOtp}>Back to sign in</button>
            </form>
          ) : (
          <>
          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="username" placeholder="you@campus.edu" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <div className="password-label"><label htmlFor="password">Password</label><button className="forgot-password-link" type="button" onClick={openReset}>Forgot password?</button></div>
            <input id="password" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            {error && <div className="form-alert" role="alert">{error}</div>}
            {getSsoErrorMessage() && <div className="form-alert" role="alert">{getSsoErrorMessage()}</div>}
            {resetMessage && <div className="fee-success" role="status">{resetMessage}</div>}
            <button className="button button-primary login-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}<span aria-hidden="true">→</span></button>
          </form>
          <div className="login-divider"><span>or</span></div>
          <a className="button login-google" href={`${api.defaults.baseURL.replace(/\/$/, '')}/auth/google`}>
            <span className="google-mark" aria-hidden="true">G</span>Continue with Google
          </a>
          <p className="auth-switch">New to campus? <Link to="/register">Create a student account</Link></p>
          </>
          )}
          <div className="login-security"><span className="security-lock">◇</span><span>Your sign-in is protected with secure, role-based access.</span></div>
        </div>
        <div className="login-copyright">© {new Date().getFullYear()} Inua Jamii Campus <span>·</span> LEARNING SYSTEM</div>
      </section>
    </main>
  )
}
