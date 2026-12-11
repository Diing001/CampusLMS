import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import api, { getErrorMessage } from '../api/client'

export default function RegisterPage() {
  const { user, loading } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [registered, setRegistered] = useState(false)

  if (loading) return <div className="loading-screen"><span className="spinner" /> Loading your workspace</div>
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await api.post('/auth/register', { name, email, password })
      setRegistered(true)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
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
            <span className="eyebrow">STUDENT ACCOUNT</span>
            <h2>{registered ? 'You’re all set' : 'Create your account'}</h2>
            <p>{registered ? 'Your account has been created with the Student role.' : 'Register to access your campus learning space. New accounts are automatically assigned the Student role.'}</p>
          </div>
          {registered ? (
            <div className="login-form">
              <div className="fee-success" role="status">Your student account has been created. You can now sign in.</div>
              <Link className="button button-primary login-submit" to="/login">Go to sign in<span aria-hidden="true">→</span></Link>
            </div>
          ) : (
            <form className="login-form" onSubmit={handleSubmit}>
              <label htmlFor="register-name">Full name</label>
              <input id="register-name" type="text" autoComplete="name" maxLength="100" placeholder="Your full name" value={name} onChange={(event) => setName(event.target.value)} required />
              <label htmlFor="register-email">Email address</label>
              <input id="register-email" type="email" autoComplete="email" maxLength="254" placeholder="you@campus.edu" value={email} onChange={(event) => setEmail(event.target.value)} required />
              <label htmlFor="register-password">Password</label>
              <input id="register-password" type="password" autoComplete="new-password" minLength="10" maxLength="128" placeholder="At least 10 characters" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <label htmlFor="register-confirm-password">Confirm password</label>
              <input id="register-confirm-password" type="password" autoComplete="new-password" minLength="10" maxLength="128" placeholder="Enter your password again" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
              {error && <div className="form-alert" role="alert">{error}</div>}
              <button className="button button-primary login-submit" type="submit" disabled={submitting}>{submitting ? 'Creating account…' : 'Create student account'}<span aria-hidden="true">→</span></button>
              <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
            </form>
          )}
          <div className="login-security"><span className="security-lock">◇</span><span>Your sign-in is protected with secure, role-based access.</span></div>
        </div>
        <div className="login-copyright">© {new Date().getFullYear()} Inua Jamii Campus <span>·</span> LEARNING SYSTEM</div>
      </section>
    </main>
  )
}
