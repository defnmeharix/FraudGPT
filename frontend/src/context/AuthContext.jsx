import { createContext, useContext, useEffect, useState } from 'react'
import { authApi } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('fraudgpt_token')
    if (!token) {
      setLoading(false)
      return
    }

    authApi.me()
      .then(({ data }) => {
        // /api/users/me returns email + authenticated; name/id come from the
        // login response saved locally.
        const savedUser = JSON.parse(localStorage.getItem('fraudgpt_user') || '{}')
        const currentUser = { ...savedUser, ...(data.user ?? data) }
        setUser(currentUser)
        localStorage.setItem('fraudgpt_user', JSON.stringify(currentUser))
      })
      .catch(() => {
        localStorage.removeItem('fraudgpt_token')
        localStorage.removeItem('fraudgpt_user')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (email, password) => {
    const { data } = await authApi.login({ email, password })
    if (!data.token) throw new Error('The login response did not contain an authentication token.')

    localStorage.setItem('fraudgpt_token', data.token)
    const currentUser = {
      id: data.id,
      name: data.name,
      email: data.email,
    }
    setUser(currentUser)
    localStorage.setItem('fraudgpt_user', JSON.stringify(currentUser))
  }

  const register = async (name, email, password) => {
    // Registration returns id/name/email but no JWT. Log in after registration.
    await authApi.register({ name, email, password })
    await login(email, password)
  }

  const logout = () => {
    localStorage.removeItem('fraudgpt_token')
    localStorage.removeItem('fraudgpt_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
