import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  TOKEN_STORAGE_KEY,
  fetchCurrentUser,
  loginUser,
  registerUser,
} from '../api/client'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(
    () => localStorage.getItem(TOKEN_STORAGE_KEY) || ''
  )
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  )

  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      setToken('')
      setUser(null)
      setIsLoading(false)
    }
    window.addEventListener('careerpilot:unauthorized', handleUnauthorized)
    return () => {
      window.removeEventListener('careerpilot:unauthorized', handleUnauthorized)
    }
  }, [])

  useEffect(() => {
    if (!token) return
    let active = true

    fetchCurrentUser()
      .then((currentUser) => {
        if (!active) return
        setUser(currentUser)
        setIsLoading(false)
      })
      .catch(() => {
        if (!active) return
        localStorage.removeItem(TOKEN_STORAGE_KEY)
        setToken('')
        setUser(null)
        setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [token])

  const login = useCallback(async ({ email, password }) => {
    const data = await loginUser({ email, password })
    localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token)
    setToken(data.access_token)
    setUser(data.user)
    setIsLoading(false)
    return data
  }, [])

  const register = useCallback(async ({ fullName, email, password }) => {
    return registerUser({ fullName, email, password })
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    setToken('')
    setUser(null)
    setIsLoading(false)
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isLoading,
      login,
      register,
      logout,
    }),
    [user, token, isLoading, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
