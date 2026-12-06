import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useToast } from '../components/Toast'
import { BrandMark } from '../components/Brand'
import { ApiError } from '../lib/api'

/** Login exclusivo do aluno, em /aluno/login — link compartilhado pelo nutricionista. */
export default function StudentLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { user, loginStudent, loading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  // Já autenticado: vai direto para a área certa.
  useEffect(() => {
    if (user) navigate(user.role === 'NUTRITIONIST' ? '/' : '/aluno', { replace: true })
  }, [user, navigate])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) { setError('Informe e-mail e senha.'); return }
    setSubmitting(true)
    try {
      await loginStudent(email.trim(), password)
      toast('Bem-vindo(a) de volta!', 'success')
      navigate('/aluno')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'E-mail ou senha inválidos. Verifique e tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || loading
  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand"><BrandMark /><span>NutriGestão<small>Gestão Nutricional</small></span></div>
        <h1>Área do aluno</h1>
        <p className="lead">Acesse com o e-mail e a senha definidos pelo seu nutricionista.</p>

        {error ? <div className="form-error" role="alert">{error}</div> : null}
        <form onSubmit={submit} noValidate>
          <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="field">
              <label htmlFor="email">E-mail</label>
              <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" required />
            </div>
            <div className="field">
              <label htmlFor="password">Senha</label>
              <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Sua senha" required />
            </div>
          </div>
          <button type="submit" className="btn block" disabled={busy} style={{ marginTop: 18 }}>
            {busy ? 'Entrando…' : 'Entrar como aluno'}
          </button>
        </form>
        <div className="auth-links">
          <Link to="/forgot-password?tipo=ALUNO">Esqueci minha senha</Link>
          <Link to="/login">Sou nutricionista</Link>
        </div>
      </div>
    </div>
  )
}
