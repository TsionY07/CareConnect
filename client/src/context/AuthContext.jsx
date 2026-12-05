import { useEffect, useState } from 'react'
import { AuthContext } from './auth-context'
import { api } from '../services/api'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  async function signIn(credentials) {
    const { data } = await api.post('/auth/login', credentials)
    setUser(data.user)
    return data.user
  }

  async function register(details) {
    const { data } = await api.post('/auth/register', details)
    setUser(data.user)
    return data.user
  }

  async function updateProfile(details) {
    const { data } = await api.patch('/auth/profile', details)
    setUser(data.user)
    return data.user
  }

  async function signOut() {
    try {
      await api.post('/auth/logout')
    } finally {
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, signIn, register, updateProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}
