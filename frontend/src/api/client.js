import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
export const GOOGLE_AUTH_URL = `${API_URL.replace(/\/$/, '')}/auth/google`

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('campus-token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export function getErrorMessage(error) {
  return error.response?.data?.message || 'Something went wrong. Please try again.'
}

export default api
