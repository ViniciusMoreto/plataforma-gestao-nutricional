import { useEffect, useState, type FormEvent } from 'react'
import { settingsApi, authApi, ApiError, type Settings } from '../lib/api'
import { Loading } from '../components/Loading'
import { useToast } from '../components/Toast'

export default function Settings() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    settingsApi.get()
      .then((s) => { setSettings(s); setLogoPreview(s.logoUrl ?? '') })
      .catch(() => setSettings({ professionalName: '', email: '' }))
      .finally(() => setLoading(false))
  }, [])

  const saveSettings = async (e: FormEvent) => {
    e.preventDefault()
    if (!settings) return
    setError('')
    if (!settings.professionalName.trim()) { setError('Informe o nome profissional.'); return }
    setSaving(true)
    try {
      // Upload de logo: se um arquivo foi escolhido, leia como data URL (a API aceita logoUrl).
      let logoUrl = settings.logoUrl
      if (logoFile) {
        logoUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
          reader.readAsDataURL(logoFile)
        })
      }
      const saved = await settingsApi.update({ ...settings, logoUrl })
      setSettings(saved)
      setLogoPreview(saved.logoUrl ?? '')
      setLogoFile(null)
      toast('Configurações salvas com sucesso.', 'success')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar as configurações.')
    } finally { setSaving(false) }
  }

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPwError('')
    if (!currentPassword || !newPassword) { setPwError('Informe a senha atual e a nova senha.'); return }
    if (newPassword.length < 8) { setPwError('A nova senha deve ter ao menos 8 caracteres.'); return }
    if (newPassword !== confirmPassword) { setPwError('A confirmação não coincide com a nova senha.'); return }
    setPwSaving(true)
    try {
      await authApi.changePassword({ currentPassword, newPassword })
      toast('Senha alterada com sucesso.', 'success')
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
    } catch (err) {
      setPwError(err instanceof ApiError ? err.message : 'Não foi possível alterar a senha.')
    } finally { setPwSaving(false) }
  }

  if (loading || !settings) return <Loading label="Carregando configurações…" />

  return (
    <div>
      <div className="page-head"><div><h1>Configurações</h1><p>Seus dados profissionais, usados nos PDFs e na plataforma.</p></div></div>

      <form onSubmit={saveSettings} noValidate>
        <div className="card">
          <h2>Dados profissionais</h2>
          <p className="sub">Estas informações aparecem nos documentos impressos (avaliações, comparações e planos).</p>
          {error ? <div className="form-error" role="alert">{error}</div> : null}
          <div className="form-grid">
            <div className="field"><label htmlFor="name">Nome profissional <span className="req">*</span></label><input id="name" value={settings.professionalName} onChange={(e) => setSettings({ ...settings, professionalName: e.target.value })} required /></div>
            <div className="field"><label htmlFor="crn">CRN</label><input id="crn" value={settings.crn ?? ''} onChange={(e) => setSettings({ ...settings, crn: e.target.value })} placeholder="Ex.: CRN-3 12345" /></div>
            <div className="field"><label htmlFor="phone">Telefone</label><input id="phone" value={settings.phone ?? ''} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} placeholder="(00) 00000-0000" /></div>
            <div className="field"><label htmlFor="email">E-mail</label><input id="email" type="email" value={settings.email ?? ''} onChange={(e) => setSettings({ ...settings, email: e.target.value })} /></div>
            <div className="field"><label htmlFor="clinic">Clínica / consultório</label><input id="clinic" value={settings.clinicName ?? ''} onChange={(e) => setSettings({ ...settings, clinicName: e.target.value })} /></div>
            <div className="field"><label htmlFor="address">Endereço</label><input id="address" value={settings.address ?? ''} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></div>
            <div className="field full"><label htmlFor="logoUrl">Foto / logo (URL)</label><input id="logoUrl" value={settings.logoUrl ?? ''} onChange={(e) => { setSettings({ ...settings, logoUrl: e.target.value }); setLogoPreview(e.target.value) }} placeholder="https://…" /></div>
            <div className="field full"><label htmlFor="logoFile">…ou envie uma imagem de logo</label><input id="logoFile" type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0] ?? null; setLogoFile(f); if (f) setLogoPreview(URL.createObjectURL(f)) }} />{logoFile ? <span className="hint">{logoFile.name}</span> : null}</div>
            {logoPreview ? <div className="field full"><span className="hint">Pré-visualização:</span><img src={logoPreview} alt="Logo / foto profissional" style={{ maxWidth: 160, maxHeight: 160, borderRadius: 12, border: '1px solid var(--border)', marginTop: 6 }} /></div> : null}
            <div className="field full"><label htmlFor="pdfFooter">Rodapé dos PDFs</label><textarea id="pdfFooter" rows={2} value={settings.pdfFooter ?? ''} onChange={(e) => setSettings({ ...settings, pdfFooter: e.target.value })} placeholder="Ex.: Documento gerado pela NutriGestão — consulte seu nutricionista antes de alterar o plano." /></div>
          </div>
          <div className="btn-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn" disabled={saving}>{saving ? 'Salvando…' : 'Salvar configurações'}</button>
          </div>
        </div>
      </form>

      <form onSubmit={changePassword} noValidate>
        <div className="card" style={{ marginTop: 16 }}>
          <h2>Trocar senha</h2>
          <p className="sub">Altere a senha da sua conta de nutricionista.</p>
          {pwError ? <div className="form-error" role="alert">{pwError}</div> : null}
          <div className="form-grid">
            <div className="field"><label htmlFor="current">Senha atual <span className="req">*</span></label><input id="current" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></div>
            <div className="field"><label htmlFor="new">Nova senha <span className="req">*</span></label><input id="new" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Mínimo de 8 caracteres" required /></div>
            <div className="field"><label htmlFor="confirm">Confirmar nova senha <span className="req">*</span></label><input id="confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /></div>
          </div>
          <div className="btn-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn secondary" disabled={pwSaving}>{pwSaving ? 'Alterando…' : 'Alterar senha'}</button>
          </div>
        </div>
      </form>
    </div>
  )
}
