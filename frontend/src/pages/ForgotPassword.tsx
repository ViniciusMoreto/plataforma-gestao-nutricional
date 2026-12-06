import { Icon } from '../components/Icons'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { authApi, ApiError } from '../lib/api'
import { BrandMark } from '../components/Brand'

export default function ForgotPassword() {
  const [params] = useSearchParams()
  const tipo = params.get('tipo') === 'ALUNO' ? 'ALUNO' as const : 'NUTRICIONISTA' as const
  // O login é único (/login) para os dois papéis; o tipo só define para
  // qual conta o token de recuperação foi gerado (o backend precisa dele).
  const backTo = '/login'
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Informe um e-mail válido.'); return }
    setSubmitting(true)
    try {
      await authApi.forgotPassword({ email: email.trim(), tipo })
      setSent(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível enviar o link. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand"><BrandMark /><span>NutriGestão<small>Gestão Nutricional</small></span></div>
        <h1>Recuperar senha</h1>
        {sent ? (
          <>
            <div className="form-success" role="status">Se o e-mail estiver cadastrado, você receberá um link de recuperação. Verifique também a caixa de spam.</div>
            <Link className="btn block" to={backTo}>Voltar para o login</Link>
          </>
        ) : (
          <>
            <p className="lead">Informe o e-mail da sua conta e enviaremos um link para redefinir a senha.</p>
            {error ? <div className="form-error" role="alert">{error}</div> : null}
            <form onSubmit={submit} noValidate>
              <div className="field">
                <label htmlFor="email">E-mail</label>
                <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" required />
              </div>
              <button type="submit" className="btn block" disabled={submitting} style={{ marginTop: 18 }}>
                {submitting ? 'Enviando…' : 'Enviar link de recuperação'}
              </button>
            </form>
            <div className="auth-links"><Link to={backTo}><Icon name="arrowLeft" size={14} /> Voltar para o login</Link></div>
          </>
        )}
      </div>
    </div>
  )
}
