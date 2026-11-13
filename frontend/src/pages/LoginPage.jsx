import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { getErrorMessage } from '../api/client'

export default function LoginPage() {
  const { user, loading, login, registerStudent } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const isRegistering = location.pathname === '/register'
  const [name, setName] = useState('')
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
      if (isRegistering) await registerStudent({ name, email, password })
      else await login({ email, password })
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
            <span className="eyebrow">{isRegistering ? 'STUDENT ACCESS' : 'CAMPUS ACCOUNT'}</span>
            <h2>{isRegistering ? 'Create your account' : 'Welcome back'}</h2>
            <p>{isRegistering ? 'Create a student account to access your campus learning space.' : 'Sign in with your campus account to continue.'}</p>
          </div>
          <form className="login-form" onSubmit={handleSubmit}>
            {isRegistering && <><label htmlFor="name">Full name</label><input id="name" type="text" autoComplete="name" maxLength="100" placeholder="Your full name" value={name} onChange={(event) => setName(event.target.value)} required /></>}
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="username" placeholder="you@campus.edu" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <div className="password-label"><label htmlFor="password">Password</label></div>
            <input id="password" type="password" autoComplete={isRegistering ? 'new-password' : 'current-password'} minLength={isRegistering ? 10 : undefined} maxLength={isRegistering ? 128 : undefined} placeholder={isRegistering ? 'At least 10 characters' : 'Enter your password'} value={password} onChange={(event) => setPassword(event.target.value)} required />
            {error && <div className="form-alert" role="alert">{error}</div>}
            <button className="button button-primary login-submit" type="submit" disabled={submitting}>{submitting ? (isRegistering ? 'Creating account…' : 'Signing in…') : (isRegistering ? 'Create student account' : 'Sign in')}<span aria-hidden="true">→</span></button>
          </form>
          <p className="auth-switch">{isRegistering ? 'Already have an account? ' : 'New student? '}<Link to={isRegistering ? '/login' : '/register'}>{isRegistering ? 'Sign in' : 'Create a student account'}</Link></p>
          {!isRegistering && <div className="login-security"><span className="security-lock">◇</span><span>Your sign-in is protected with secure, role-based access.</span></div>}
        </div>
        <div className="login-copyright">© {new Date().getFullYear()} Arel Campus <span>·</span> LEARNING SYSTEM</div>
      </section>
    </main>
  )
}
