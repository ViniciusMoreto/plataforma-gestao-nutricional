import { Icon } from '../components/Icons'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authApi, ApiError } from '../lib/api'
import { useToast } from '../components/Toast'
import { BrandMark } from '../components/Brand'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  // O link de recuperação carrega o tipo (?tipo=ALUNO) desde o
  // forgot-password — sem ele o aluno cairia no login do nutricionista.
  // O backend não envia e-mail nesta versão: o link que o nutricionista/
  // aluno receber (ou o token do log em dev) deve ser
  // /reset-password?token=...&tipo=ALUNO para alunos.
  const tipo = params.get('tipo') === 'ALUNO' ? 'ALUNO' as const : 'NUTRICIONISTA' as const
  const loginPath = tipo === 'ALUNO' ? '/aluno/login' : '/login'
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()
  const { toast } = useToast()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!token) { setError('Link inválido ou expirado. Solicite um novo link de recuperação.'); return }
    if (password.length < 8) { setError('A nova senha deve ter ao menos 8 caracteres.'); return }
    if (password !== confirm) { setError('As senhas não coincidem.'); return }
    setSubmitting(true)
    try {
      await authApi.resetPassword({ token, password })
      toast('Senha redefinida com sucesso. Faça login com a nova senha.', 'success')
      navigate(loginPath)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível redefinir a senha. O link pode ter expirado.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand"><BrandMark /><span>NutriGestão<small>Gestão Nutricional</small></span></div>
        <h1>Redefinir senha</h1>
        <p className="lead">Crie uma nova senha para a sua conta.</p>
        {!token ? <div className="form-error" role="alert">Link de recuperação inválido. Solicite um novo link em “Esqueci minha senha”.</div> : null}
        {error ? <div className="form-error" role="alert">{error}</div> : null}
        <form onSubmit={submit} noValidate>
          <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="field">
              <label htmlFor="password">Nova senha <span className="req">*</span></label>
              <input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo de 8 caracteres" required />
            </div>
            <div className="field">
              <label htmlFor="confirm">Confirmar nova senha <span className="req">*</span></label>
              <input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repita a nova senha" required />
            </div>
          </div>
          <button type="submit" className="btn block" disabled={submitting || !token} style={{ marginTop: 18 }}>
            {submitting ? 'Redefinindo…' : 'Redefinir senha'}
          </button>
        </form>
        <div className="auth-links"><Link to={loginPath}><Icon name="arrowLeft" size={14} /> Voltar para o login</Link></div>
      </div>
    </div>
  )
}
