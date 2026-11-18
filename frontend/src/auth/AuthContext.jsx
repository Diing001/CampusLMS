import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('campus-token')
    if (!token) {
      setLoading(false)
      return
    }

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
    return data
  }

  async function verifyLoginOtp(challenge) {
    const { data } = await api.post('/auth/verify-login-otp', challenge)
    localStorage.setItem('campus-token', data.token)
    setUser(data.user)
  }

  async function registerStudent(details) {
    const { data } = await api.post('/auth/register', details)
    localStorage.setItem('campus-token', data.token)
    setUser(data.user)
  }

  const completeGoogleLogin = useCallback(async (token) => {
    localStorage.setItem('campus-token', token)
    try {
      const { data } = await api.get('/auth/me')
      setUser(data.user)
    } catch (error) {
      localStorage.removeItem('campus-token')
      setUser(null)
      throw error
    }
  }, [])

  function logout() {
    localStorage.removeItem('campus-token')
    setUser(null)
  }

  const value = useMemo(() => ({
    user,
    loading,
    login,
    verifyLoginOtp,
    registerStudent,
    completeGoogleLogin,
    logout,
    hasPermission: (permission) => user?.role?.permissions?.some(
      (granted) => granted === '*' || granted === permission,
    ) || false,
  }), [user, loading, completeGoogleLogin])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
