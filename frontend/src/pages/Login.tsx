import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useToast } from '../components/Toast'
import { BrandMark } from '../components/Brand'
import { ApiError } from '../lib/api'

export default function Login() {
  const [tab, setTab] = useState<'NUTRITIONIST' | 'STUDENT'>('NUTRITIONIST')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { loginNutritionist, loginStudent, loading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) { setError('Informe e-mail e senha.'); return }
    setSubmitting(true)
    try {
      if (tab === 'NUTRITIONIST') {
        await loginNutritionist(email.trim(), password)
        toast('Bem-vindo(a) de volta!', 'success')
        navigate('/')
      } else {
        await loginStudent(email.trim(), password)
        toast('Bem-vindo(a) de volta!', 'success')
        navigate('/aluno')
      }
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
        <p className="lead">Acesse com a sua conta de nutricionista ou de aluno.</p>

        <div className="tabs" role="tablist" aria-label="Tipo de conta">
          <button type="button" role="tab" aria-selected={tab === 'NUTRITIONIST'} className={`tab${tab === 'NUTRITIONIST' ? ' active' : ''}`} onClick={() => { setTab('NUTRITIONIST'); setError('') }}>Nutricionista</button>
          <button type="button" role="tab" aria-selected={tab === 'STUDENT'} className={`tab${tab === 'STUDENT' ? ' active' : ''}`} onClick={() => { setTab('STUDENT'); setError('') }}>Aluno</button>
        </div>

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
            {busy ? 'Entrando…' : tab === 'NUTRITIONIST' ? 'Entrar como nutricionista' : 'Entrar como aluno'}
          </button>
        </form>
        <div className="auth-links">
          <Link to="/forgot-password">Esqueci minha senha</Link>
          {tab === 'NUTRITIONIST' ? <Link to="/setup">Primeiro acesso? Criar conta do nutricionista</Link> : null}
        </div>
      </div>
    </div>
  )
}
