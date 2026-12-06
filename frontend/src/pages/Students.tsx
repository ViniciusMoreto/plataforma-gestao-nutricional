import { Icon } from '../components/Icons'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { studentsApi, ApiError, type Student, type StudentInput } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { ConfirmModal } from '../components/ConfirmModal'
import { useToast } from '../components/Toast'
import { formatDate } from '../lib/format'

const emptyForm: StudentInput = { name: '', email: '', password: '', phone: '', birthDate: '', gender: '', goal: '', notes: '', active: true }

export default function Students() {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Student | null>(null)
  const [form, setForm] = useState<StudentInput>(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<Student | null>(null)
  const [deleting, setDeleting] = useState(false)
  const { toast } = useToast()

  const load = async () => {
    setLoading(true)
    try {
      setStudents(await studentsApi.list())
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível carregar os alunos.', 'error')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      if (filter === 'ACTIVE' && !s.active) return false
      if (filter === 'INACTIVE' && s.active) return false
      if (q && !s.name.toLowerCase().includes(q) && !s.email.toLowerCase().includes(q)) return false
      return true
    })
  }, [students, search, filter])

  const openCreate = () => { setEditing(null); setForm(emptyForm); setFormError(''); setShowForm(true) }
  const openEdit = (s: Student) => {
    setEditing(s)
    setForm({ name: s.name, email: s.email, password: '', phone: s.phone ?? '', birthDate: s.birthDate?.slice(0, 10) ?? '', gender: s.gender ?? '', goal: s.goal ?? '', notes: s.notes ?? '', active: s.active })
    setFormError('')
    setShowForm(true)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (form.name.trim().length < 2) { setFormError('Informe o nome completo do aluno.'); return }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) { setFormError('Informe um e-mail válido.'); return }
    // Data de nascimento e sexo são obrigatórios no backend — sem eles o
    // cadastro volta com "Required" mesmo com o resto preenchido.
    if (!form.birthDate) { setFormError('Informe a data de nascimento do aluno.'); return }
    if (!form.gender) { setFormError('Selecione o sexo do aluno.'); return }
    if (!editing && (!form.password || form.password.length < 8)) { setFormError('Defina uma senha inicial com ao menos 8 caracteres — é ela que o aluno usará para entrar.'); return }
    if (form.password && form.password.length < 8) { setFormError('A nova senha deve ter ao menos 8 caracteres.'); return }
    setSaving(true)
    try {
      const payload: StudentInput = { ...form, name: form.name.trim(), email: form.email.trim(), birthDate: form.birthDate || undefined }
      if (!payload.password) delete payload.password
      if (editing) {
        await studentsApi.update(editing.id, payload)
        toast('Aluno atualizado com sucesso.', 'success')
      } else {
        await studentsApi.create(payload)
        toast('Aluno criado com sucesso. As credenciais foram definidas no formulário.', 'success')
      }
      setShowForm(false)
      await load()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Não foi possível salvar o aluno.')
    } finally {
      setSaving(false)
    }
  }

  const copyStudentLoginLink = async () => {
    const url = `${window.location.origin}/aluno/login`
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copiado! Envie ao aluno para ele entrar na área do aluno.', 'success')
    } catch {
      toast(`Não foi possível copiar automaticamente. O link é: ${url}`, 'error')
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await studentsApi.remove(toDelete.id)
      toast('Aluno excluído.', 'success')
      setToDelete(null)
      await load()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível excluir o aluno.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <Loading label="Carregando alunos…" />

  return (
    <div>
      <div className="page-head">
        <div><h1>Alunos</h1><p>{students.length} aluno(s) cadastrado(s).</p></div>
        <div className="btn-row">
          <button type="button" className="btn secondary" onClick={copyStudentLoginLink}><Icon name="link" size={16} /> Link de login do aluno</button>
          <button type="button" className="btn" onClick={openCreate}><Icon name="plus" size={16} /> Novo aluno</button>
        </div>
      </div>

      {showForm ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2>{editing ? `Editar aluno — ${editing.name}` : 'Novo aluno'}</h2>
          <p className="sub">{editing ? 'Atualize os dados do aluno. Deixe a senha em branco para mantê-la.' : 'Cadastre o aluno e defina a senha que ele usará para entrar na área do aluno.'}</p>
          {formError ? <div className="form-error" role="alert">{formError}</div> : null}
          <form onSubmit={submit} noValidate>
            <div className="form-grid">
              <div className="field"><label htmlFor="f-name">Nome completo <span className="req">*</span></label><input id="f-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
              <div className="field"><label htmlFor="f-email">E-mail <span className="req">*</span></label><input id="f-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /><span className="hint">Login do aluno.</span></div>
              <div className="field"><label htmlFor="f-password">{editing ? 'Nova senha (opcional)' : 'Senha inicial do aluno *'}</label><input id="f-password" type="password" autoComplete="new-password" value={form.password ?? ''} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={editing ? 'Deixe em branco para manter' : 'Mínimo de 8 caracteres'} /><span className="hint">Compartilhe essa senha com o aluno com segurança.</span></div>
              <div className="field"><label htmlFor="f-phone">Telefone</label><input id="f-phone" value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(00) 00000-0000" /></div>
              <div className="field"><label htmlFor="f-birth">Data de nascimento <span className="req">*</span></label><input id="f-birth" type="date" value={form.birthDate ?? ''} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} required /></div>
              <div className="field"><label htmlFor="f-gender">Sexo <span className="req">*</span></label><select id="f-gender" value={form.gender ?? ''} onChange={(e) => setForm({ ...form, gender: e.target.value })} required><option value="">Selecionar…</option><option value="Feminino">Feminino</option><option value="Masculino">Masculino</option><option value="Outro">Outro</option></select></div>
              <div className="field full"><label htmlFor="f-goal">Objetivo</label><input id="f-goal" value={form.goal ?? ''} onChange={(e) => setForm({ ...form, goal: e.target.value })} placeholder="Ex.: perda de peso, ganho de massa muscular" /></div>
              <div className="field full"><label htmlFor="f-notes">Observações</label><textarea id="f-notes" rows={3} value={form.notes ?? ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
              <label className="checkbox-row"><input type="checkbox" checked={form.active ?? true} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Aluno ativo</label>
            </div>
            <div className="btn-row" style={{ marginTop: 16 }}>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Criar aluno'}</button>
              <button type="button" className="btn secondary" onClick={() => setShowForm(false)}>Cancelar</button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="toolbar">
        <label className="search"><Icon name="search" size={18} /><input aria-label="Buscar aluno por nome" placeholder="Buscar por nome ou e-mail…" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <select className="input" aria-label="Filtrar por status" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="ALL">Todos</option><option value="ACTIVE">Ativos</option><option value="INACTIVE">Inativos</option>
        </select>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <EmptyState icon={<Icon name="users" />} title={students.length === 0 ? 'Nenhum aluno cadastrado' : 'Nenhum aluno encontrado'} description={students.length === 0 ? 'Cadastre o primeiro aluno para começar o acompanhamento.' : 'Ajuste a busca ou o filtro.'} action={students.length === 0 ? <button type="button" className="btn" onClick={openCreate}>Cadastrar primeiro aluno</button> : undefined} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Aluno</th><th>Objetivo</th><th>Última avaliação</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td><Link to={`/alunos/${s.id}`}><b>{s.name}</b></Link><br /><span style={{ color: 'var(--muted)', fontSize: 13 }}>{s.email}{s.phone ? ` • ${s.phone}` : ''}</span></td>
                    <td>{s.goal ?? '—'}</td>
                    <td>{s.lastAssessmentAt ? formatDate(s.lastAssessmentAt) : 'Nunca avaliado'}</td>
                    <td><span className={`badge ${s.active ? 'green' : 'gray'}`}><span className={`dot ${s.active ? 'green' : 'gray'}`} />{s.active ? 'Ativo' : 'Inativo'}</span></td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button type="button" className="btn secondary sm" onClick={() => openEdit(s)}>Editar</button>{' '}
                      <button type="button" className="btn danger-outline sm" onClick={() => setToDelete(s)}>Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal open={!!toDelete} title="Excluir aluno?" message={`Tem certeza de que deseja excluir ${toDelete?.name ?? ''}? Todas as avaliações, planos e arquivos vinculados também serão removidos. Esta ação não pode ser desfeita.`} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} loading={deleting} />
    </div>
  )
}
