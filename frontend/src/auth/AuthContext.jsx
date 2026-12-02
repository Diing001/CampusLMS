import { useEffect, useMemo, useState } from 'react'
import api from '../api/client'
import { AuthContext } from './context'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('campus-token')))

  useEffect(() => {
    const token = localStorage.getItem('campus-token')
    if (!token) return

    api.get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => {
        localStorage.removeItem('campus-token')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  async function login(credentials) {
    const { data } = await api.post('/auth/login', credentials)
    if (data.otpRequired) return data
    localStorage.setItem('campus-token', data.token)
    setUser(data.user)
    return data
  }

  async function verifyEmailOtp(challengeId, code) {
    const { data } = await api.post('/auth/verify-email-otp', { challengeId, code })
    localStorage.setItem('campus-token', data.token)
    setUser(data.user)
  }

  async function changePassword(credentials) {
    const { data } = await api.patch('/auth/password', credentials)
    return data
  }

  function logout() {
    localStorage.removeItem('campus-token')
    setUser(null)
  }

  const value = useMemo(() => ({
    user,
    loading,
    login,
    verifyEmailOtp,
    changePassword,
    logout,
    hasPermission: (permission) => user?.role?.permissions?.some(
      (granted) => granted === '*' || granted === permission,
    ) || false,
  }), [user, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
