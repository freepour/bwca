'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { User } from '@/lib/auth'
import { SESSION_EXPIRED_EVENT } from '@/lib/session-client'

interface AuthContextType {
  user: User | null
  login: (username: string, password: string) => Promise<boolean>
  logout: () => void
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const clearUser = () => {
    setUser(null)
    localStorage.removeItem('bwca_user')
  }

  useEffect(() => {
    // Show the stored user right away, then confirm with the server: the
    // session cookie is what the API actually checks, and logins from before
    // it existed don't have one.
    const storedUser = localStorage.getItem('bwca_user')
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser))
      } catch (error) {
        localStorage.removeItem('bwca_user')
      }
    }
    setIsLoading(false)

    fetch('/api/session', { cache: 'no-store' })
      .then(response => response.json())
      .then(data => {
        if (data.user) {
          setUser(data.user)
          localStorage.setItem('bwca_user', JSON.stringify(data.user))
        } else {
          clearUser()
        }
      })
      // Offline or the server hiccuped: keep what we have rather than log out
      .catch(() => {})

    window.addEventListener(SESSION_EXPIRED_EVENT, clearUser)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, clearUser)
  }, [])

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      })

      const data = await response.json()

      if (data.success && data.user) {
        setUser(data.user)
        localStorage.setItem('bwca_user', JSON.stringify(data.user))
        return true
      }
      return false
    } catch (error) {
      console.error('Login error:', error)
      return false
    }
  }

  const logout = () => {
    clearUser()
    fetch('/api/logout', { method: 'POST' }).catch(() => {})
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
