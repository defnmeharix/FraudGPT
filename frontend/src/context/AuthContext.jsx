import { createContext, useContext, useEffect, useState } from 'react'
import { authApi, setUnauthorizedHandler } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))
    return () => setUnauthorizedHandler(null)
  }, [])

  useEffect(() => {
    let active = true
    localStorage.removeItem('fraudgpt_token')
    localStorage.removeItem('fraudgpt_user')
    authApi.csrf()
      .then(() => authApi.me())
      .then(({ data }) => {
        if (active) setUser(data.user ?? data)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const login = async (email, password) => {
    await authApi.csrf()
    const { data } = await authApi.login({ email, password })
    setUser({ id: data.id, name: data.name, email: data.email })
  }

  const register = async (name, email, password) => {
    // Registration returns id/name/email but no JWT. Log in after registration.
    await authApi.csrf()
    await authApi.register({ name, email, password })
    await login(email, password)
  }

  const logout = async () => {
    try {
      await authApi.csrf()
      await authApi.logout()
    } finally {
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
