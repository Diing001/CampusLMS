import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function GoogleAuthCallbackPage() {
  const { completeGoogleLogin } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token')
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    if (!token) {
      setError('Google sign-in could not be completed. Please try again.')
      return undefined
    }

    let active = true
    completeGoogleLogin(token)
      .then(() => {
        if (active) navigate('/', { replace: true })
      })
      .catch(() => {
        if (active) setError('Google sign-in could not be completed. Please try again.')
      })

    return () => { active = false }
  }, [completeGoogleLogin, navigate])

  if (error) {
    return <div className="loading-screen">{error} <Link to="/login">Return to sign in</Link></div>
  }
  return <div className="loading-screen"><span className="spinner" /> Completing Google sign-in</div>
}
