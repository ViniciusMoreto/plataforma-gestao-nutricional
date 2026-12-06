import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi, TOKEN_KEY, USER_KEY, type Role, type User } from './api'

interface AuthContextValue {
  user: User | null
  token: string | null
  loading: boolean
  /** Login único (nutricionista ou aluno) — POST /auth/entrar. */
  login: (email: string, password: string) => Promise<User>
  loginNutritionist: (email: string, password: string) => Promise<void>
  loginStudent: (email: string, password: string) => Promise<void>
  setup: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
  isNutritionist: boolean
  isStudent: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => loadUser())
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Se o token sumiu (logout em outra aba), limpa a sessão.
    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY && !e.newValue) {
        setUser(null)
        setToken(null)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const persist = useCallback((res: { token: string; user: User }) => {
    localStorage.setItem(TOKEN_KEY, res.token)
    localStorage.setItem(USER_KEY, JSON.stringify(res.user))
    setToken(res.token)
    setUser(res.user)
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true)
      try {
        const res = await authApi.loginUnificado({ email, password })
        persist(res)
        return res.user
      } finally {
        setLoading(false)
      }
    },
    [persist],
  )

  const loginNutritionist = useCallback(
    async (email: string, password: string) => {
      const user = await login(email, password)
      if (user.role !== 'NUTRITIONIST') throw new Error('Esta conta não é de nutricionista.')
    },
    [login],
  )

  const loginStudent = useCallback(
    async (email: string, password: string) => {
      const user = await login(email, password)
      if (user.role !== 'STUDENT') throw new Error('Esta conta não é de aluno.')
    },
    [login],
  )

  const setup = useCallback(
    async (name: string, email: string, password: string) => {
      setLoading(true)
      try {
        // O backend não devolve token no setup: só cria a conta.
        // Não persiste sessão aqui; o usuário entra em seguida pelo login.
        await authApi.setup({ name, email, password })
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setUser(null)
    setToken(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      login,
      loginNutritionist,
      loginStudent,
      setup,
      logout,
      isNutritionist: user?.role === 'NUTRITIONIST',
      isStudent: user?.role === 'STUDENT',
    }),
    [user, token, loading, login, loginNutritionist, loginStudent, setup, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return ctx
}

export type { Role }
