import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useToast } from '../components/Toast'
import { BrandMark } from '../components/Brand'
import { ApiError } from '../lib/api'

/** Login único: o mesmo formulário serve para nutricionista e aluno.
 * O backend (POST /auth/entrar) descobre o tipo de conta pelo e-mail
 * e a página redireciona para a área certa conforme o papel devolvido.
 * Não há credencial pré-definida: cada um entra com o e-mail e a senha
 * da própria conta (a do nutricionista é criada no primeiro acesso). */
export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { user, login, loading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  // Já autenticado (ex.: voltou pelo botão do navegador): vai direto para
  // a área certa em vez de mostrar o login de novo.
  useEffect(() => {
    if (user) navigate(user.role === 'NUTRITIONIST' ? '/' : '/aluno', { replace: true })
  }, [user, navigate])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) { setError('Informe e-mail e senha.'); return }
    setSubmitting(true)
    try {
      const loggedUser = await login(email.trim(), password)
      toast('Bem-vindo(a) de volta!', 'success')
      navigate(loggedUser.role === 'NUTRITIONIST' ? '/' : '/aluno')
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
        <h1>Entrar na plataforma</h1>
        <p className="lead">Acesse com o seu e-mail e senha.</p>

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
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
        <div className="auth-links">
          <Link to="/forgot-password">Esqueci minha senha</Link>
        </div>
      </div>
    </div>
  )
}
