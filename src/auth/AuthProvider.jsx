import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getSession,
  login as loginRequest,
  loginDemo as loginDemoRequest,
  logout as logoutRequest,
} from '@/services/authService.js'
import { onSessionExpired } from '@/services/solicitudesService.js'
import { AuthContext } from './authContext.js'

const ANONYMOUS = { status: 'anonymous', user: null }
const EXPIRED = { ...ANONYMOUS, sessionExpired: true }

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null })

  useEffect(() => {
    const controller = new AbortController()

    getSession({ signal: controller.signal })
      .then((user) => {
        setState(user ? { status: 'authenticated', user } : ANONYMOUS)
      })
      .catch(() => {
        if (!controller.signal.aborted) setState(ANONYMOUS)
      })

    return () => controller.abort()
  }, [])

  // Si la sesión vence durante el uso, RequireAuth redirige al login.
  useEffect(
    () =>
      onSessionExpired(() => {
        setState((current) => (current.status === 'authenticated' ? EXPIRED : current))
      }),
    [],
  )

  const login = useCallback(async (email, password) => {
    const user = await loginRequest(email, password)
    setState({ status: 'authenticated', user })
  }, [])

  const loginDemo = useCallback(async (id) => {
    const user = await loginDemoRequest(id)
    setState({ status: 'authenticated', user })
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } finally {
      setState(ANONYMOUS)
    }
  }, [])

  const value = useMemo(
    () => ({
      ...state,
      can: (permission) => Boolean(state.user?.permisos?.includes(permission)),
      login,
      loginDemo,
      logout,
    }),
    [state, login, loginDemo, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
