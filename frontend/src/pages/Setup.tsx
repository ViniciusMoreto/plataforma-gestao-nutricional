import { Icon } from '../components/Icons'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useToast } from '../components/Toast'
import { BrandMark } from '../components/Brand'
import { ApiError, authApi } from '../lib/api'

export default function Setup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [alreadyDone, setAlreadyDone] = useState(false)
  const { setup, loading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    let cancelled = false
    authApi.setupStatus()
      .then((res) => { if (!cancelled && res.setupDone) setAlreadyDone(true) })
      .catch(() => { /* sem conexão: deixa o formulário tentar normalmente */ })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!alreadyDone) return
    const timer = window.setTimeout(() => navigate('/login'), 3000)
    return () => window.clearTimeout(timer)
  }, [alreadyDone, navigate])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (name.trim().length < 3) { setError('Informe o nome completo.'); return }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Informe um e-mail válido.'); return }
    if (password.length < 8) { setError('A senha deve ter ao menos 8 caracteres.'); return }
    if (password !== confirm) { setError('As senhas não coincidem.'); return }
    setSubmitting(true)
    try {
      await setup(name.trim(), email.trim(), password)
      toast('Conta do nutricionista criada com sucesso! Agora entre com seu e-mail e senha.', 'success')
      navigate('/login')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar a conta. Ela pode já existir — tente entrar.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand"><BrandMark /><span>NutriGestão<small>Gestão Nutricional</small></span></div>
        <h1>Primeiro acesso</h1>
        {alreadyDone ? (
          <div className="form-success" role="status">A conta do nutricionista já foi criada. Você será levado para o login.</div>
        ) : (
          <p className="lead">Crie a conta única do nutricionista administrador. Esta etapa só pode ser feita uma vez.</p>
        )}
        {error ? <div className="form-error" role="alert">{error}</div> : null}
        {alreadyDone ? null : (<form onSubmit={submit} noValidate>
          <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="field">
              <label htmlFor="name">Nome completo <span className="req">*</span></label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Ana Silva" required />
            </div>
            <div className="field">
              <label htmlFor="email">E-mail <span className="req">*</span></label>
              <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" required />
            </div>
            <div className="field">
              <label htmlFor="password">Senha <span className="req">*</span></label>
              <input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo de 8 caracteres" required />
            </div>
            <div className="field">
              <label htmlFor="confirm">Confirmar senha <span className="req">*</span></label>
              <input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repita a senha" required />
            </div>
          </div>
          <button type="submit" className="btn block" disabled={submitting || loading} style={{ marginTop: 18 }}>
            {submitting ? 'Criando conta…' : 'Criar conta do nutricionista'}
          </button>
        </form>)}
        <div className="auth-links"><Link to="/login"><Icon name="arrowLeft" size={14} /> Voltar para o login</Link></div>
      </div>
    </div>
  )
}
