import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { getErrorMessage } from '../api/client'

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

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

  return (
    <main className="login-page">
      <section className="login-showcase">
        <div className="login-brand"><div className="brand-mark">A</div><strong>arel campus</strong></div>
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
          <div className="mobile-login-brand"><div className="brand-mark">A</div><strong>arel campus</strong></div>
          <div className="login-heading">
            <span className="eyebrow">CAMPUS ACCOUNT</span>
            <h2>Welcome back</h2>
            <p>Sign in with the account details provided by your campus administrator.</p>
          </div>
          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="username" placeholder="you@campus.edu" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <div className="password-label"><label htmlFor="password">Password</label></div>
            <input id="password" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            {error && <div className="form-alert" role="alert">{error}</div>}
            <button className="button button-primary login-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}<span aria-hidden="true">→</span></button>
          </form>
          <div className="login-security"><span className="security-lock">◇</span><span>Your sign-in is protected with secure, role-based access.</span></div>
        </div>
        <div className="login-copyright">© {new Date().getFullYear()} Arel Campus <span>·</span> LEARNING SYSTEM</div>
      </section>
    </main>
  )
}
