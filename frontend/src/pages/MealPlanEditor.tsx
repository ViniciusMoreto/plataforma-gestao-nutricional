import { Icon } from '../components/Icons'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { mealPlansApi, studentsApi, filesApi, ApiError, type Meal, type MealPlanInput, type Student, type FileItem } from '../lib/api'
import { Loading } from '../components/Loading'
import { useToast } from '../components/Toast'
import { formatDate, formatFileSize } from '../lib/format'

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024 // limite do backend (10 MB)

function isImageFile(file: File | FileItem): boolean {
  // File (escolha recém-feita) tem MIME em .type; FileItem (já salvo) tem
  // .mimeType — e .type nele é o enum 'FOTO'/'PLANO', não um MIME.
  if (file instanceof File) return file.type.startsWith('image/')
  return file.mimeType?.startsWith('image/') ?? file.type === 'FOTO'
}

function attachmentTitle(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || fileName
}

function newMeal(): Meal {
  return { name: '', time: '07:00', foods: [{ name: '', quantity: 0, unit: 'g', notes: '' }] }
}

export default function MealPlanEditor() {
  const { id } = useParams<{ id?: string }>()
  const [params] = useSearchParams()
  const isEdit = !!id
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [studentId, setStudentId] = useState(params.get('studentId') ?? '')
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<'ACTIVE' | 'DRAFT' | 'ARCHIVED'>('DRAFT')
  const [validFrom, setValidFrom] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [meals, setMeals] = useState<Meal[]>([newMeal()])
  const [guidelines, setGuidelines] = useState('')
  const [substitutions, setSubstitutions] = useState('')
  // Recomendações/observações não têm campo nesta tela, mas existem no
  // backend: são lidas e devolvidas no save para não sumirem ao recarregar.
  const [recommendations, setRecommendations] = useState('')
  const [planNotes, setPlanNotes] = useState('')
  // Anexos do plano (foto/PDF): em edição, enviados na hora; na criação,
  // o plano ainda não tem id — os arquivos ficam em `pendingFiles` e são
  // enviados logo após o plano ser criado (uploadPendingAttachments).
  const [attachments, setAttachments] = useState<FileItem[]>([])
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [uploadingAttachments, setUploadingAttachments] = useState(false)
  const [attachError, setAttachError] = useState('')
  const attachInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    const load = async () => {
      try {
        const s = await studentsApi.list()
        setStudents(s)
        if (id) {
          const p = await mealPlansApi.get(id)
          setStudentId(p.studentId); setTitle(p.title); setStatus(p.status)
          setValidFrom(p.validFrom?.slice(0, 10) ?? ''); setValidUntil(p.validUntil?.slice(0, 10) ?? '')
          setMeals(p.meals.length ? p.meals : [newMeal()])
          setGuidelines(p.guidelines ?? ''); setSubstitutions(p.substitutions ?? '')
          setRecommendations(p.recommendations ?? ''); setPlanNotes(p.notes ?? '')
          setAttachments(await filesApi.listByMealPlan(id).catch(() => []))
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível carregar o plano.')
      } finally { setLoading(false) }
    }
    load()
  }, [id])

  const updateMeal = (i: number, patch: Partial<Meal>) => setMeals(meals.map((m, idx) => (idx === i ? { ...m, ...patch } : m)))
  const updateFood = (mi: number, fi: number, patch: Partial<Meal['foods'][number]>) =>
    setMeals(meals.map((m, idx) => (idx === mi ? { ...m, foods: m.foods.map((f, j) => (j === fi ? { ...f, ...patch } : f)) } : m)))

  const uploadAttachmentFile = async (planId: string, file: File): Promise<FileItem> => {
    const image = file.type.startsWith('image/')
    return filesApi.upload(studentId, {
      title: attachmentTitle(file.name),
      type: image ? 'IMAGE' : 'PLANO',
      category: image ? 'OUTRA' : undefined,
      documentCategory: image ? undefined : 'Plano alimentar',
      file,
      mealPlanId: planId,
    })
  }

  const uploadPendingAttachments = async (planId: string) => {
    if (pendingFiles.length === 0) return
    setUploadingAttachments(true)
    try {
      const uploaded = await Promise.all(pendingFiles.map((f) => uploadAttachmentFile(planId, f)))
      setAttachments((prev) => [...prev, ...uploaded])
      setPendingFiles([])
    } finally { setUploadingAttachments(false) }
  }

  const handleAttachFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setAttachError('')
    if (!studentId) { setAttachError('Selecione o aluno antes de anexar arquivos.'); return }
    const chosen = Array.from(files)
    const invalid = chosen.find((f) => !(f.type.startsWith('image/') || f.type === 'application/pdf'))
    if (invalid) { setAttachError(`“${invalid.name}” não é imagem nem PDF. Envie foto (JPG, PNG ou WebP) ou PDF.`); return }
    const big = chosen.find((f) => f.size > MAX_ATTACHMENT_BYTES)
    if (big) { setAttachError(`“${big.name}” passa de 10 MB.`); return }
    // Na criação o plano ainda não existe: guarda e envia após criar.
    if (!isEdit || !id) { setPendingFiles((prev) => [...prev, ...chosen]); return }
    setUploadingAttachments(true)
    try {
      const uploaded = await Promise.all(chosen.map((f) => uploadAttachmentFile(id, f)))
      setAttachments((prev) => [...prev, ...uploaded])
      toast(`${uploaded.length === 1 ? 'Anexo enviado.' : `${uploaded.length} anexos enviados.`}`, 'success')
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Não foi possível enviar o anexo.')
    } finally { setUploadingAttachments(false) }
  }

  const removeAttachment = async (file: FileItem) => {
    try {
      await filesApi.remove(file.id)
      setAttachments((prev) => prev.filter((a) => a.id !== file.id))
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Não foi possível remover o anexo.')
    }
  }

  const downloadAttachment = async (file: FileItem) => {
    try {
      const blob = await filesApi.download(file.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = file.fileName || file.title
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Não foi possível baixar o anexo.')
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!studentId) { setError('Selecione o aluno.'); return }
    if (title.trim().length < 2) { setError('Informe um título para o plano.'); return }
    if (meals.some((m) => !m.name.trim())) { setError('Todas as refeições precisam de um nome (ex.: Café da manhã).'); return }
    if (meals.some((m) => m.foods.some((f) => !f.name.trim() || !f.quantity || f.quantity <= 0))) { setError('Todos os alimentos precisam de nome e quantidade maior que zero.'); return }
    const payload: MealPlanInput = {
      studentId, title: title.trim(), status,
      validFrom: validFrom || null, validUntil: validUntil || null,
      meals: meals.map((m) => ({ ...m, foods: m.foods.map((f) => ({ ...f, quantity: Number(f.quantity) })) })),
      guidelines: guidelines.trim() || undefined, substitutions: substitutions.trim() || undefined,
      recommendations: recommendations.trim() || undefined, notes: planNotes.trim() || undefined,
    }
    setSaving(true)
    try {
      if (isEdit && id) {
        await mealPlansApi.update(id, payload)
        await uploadPendingAttachments(id)
        toast('Plano atualizado com sucesso.', 'success')
      } else {
        const created = await mealPlansApi.create(payload)
        await uploadPendingAttachments(created.id)
        toast('Plano alimentar criado com sucesso.', 'success')
      }
      navigate('/planos')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar o plano.')
    } finally { setSaving(false) }
  }

  if (loading) return <Loading label="Carregando plano…" />
  const student = students.find((s) => s.id === studentId)

  return (
    <div>
      <div className="print-only print-header">
        <h1>Plano alimentar — {title || 'NutriGestão'}</h1>
        <p>{student?.name ?? ''}{validUntil ? ` • Válido até ${formatDate(validUntil)}` : ''}</p>
      </div>
      <div className="page-head no-print">
        <div><h1>{isEdit ? 'Editar plano alimentar' : 'Novo plano alimentar'}</h1><p>Monte as refeições, os alimentos e as orientações do aluno.</p></div>
        <div className="btn-row">
          {isEdit ? <button type="button" className="btn secondary" onClick={() => window.print()}><Icon name="printer" size={16} /> Imprimir / Exportar PDF</button> : null}
          <button type="button" className="btn secondary" onClick={() => navigate('/planos')}>Voltar</button>
        </div>
      </div>

      {error ? <div className="form-error no-print" role="alert">{error}</div> : null}

      <form onSubmit={submit} noValidate>
        <div className="card no-print">
          <div className="form-grid">
            <div className="field"><label htmlFor="student">Aluno <span className="req">*</span></label>
              <select id="student" value={studentId} onChange={(e) => setStudentId(e.target.value)} required disabled={isEdit}>
                <option value="">Selecionar aluno…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="title">Título do plano <span className="req">*</span></label><input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Plano de emagrecimento — 2.000 kcal" required /></div>
            <div className="field"><label htmlFor="status">Status</label>
              <select id="status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                <option value="DRAFT">Rascunho</option><option value="ACTIVE">Ativo</option><option value="ARCHIVED">Arquivado</option>
              </select>
            </div>
            <div className="field"><label htmlFor="vf">Válido de</label><input id="vf" type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} /></div>
            <div className="field"><label htmlFor="vu">Válido até</label><input id="vu" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} /></div>
          </div>
        </div>

        <div className="card" style={{ marginTop: 16 }}>
          <h2>Refeições</h2>
          <p className="sub">Adicione as refeições do dia com horário e alimentos.</p>
          {meals.map((meal, mi) => (
            <div key={mi} className="meal-block">
              <div className="meal-block-head">
                <div className="field"><label htmlFor={`meal-name-${mi}`}>Refeição</label><input id={`meal-name-${mi}`} value={meal.name} onChange={(e) => updateMeal(mi, { name: e.target.value })} placeholder="Ex.: Café da manhã" /></div>
                <div className="field"><label htmlFor={`meal-time-${mi}`}>Horário</label><input id={`meal-time-${mi}`} type="time" value={meal.time} onChange={(e) => updateMeal(mi, { time: e.target.value })} /></div>
                <button type="button" className="btn danger-outline sm" disabled={meals.length <= 1} onClick={() => setMeals(meals.filter((_, i) => i !== mi))}>Remover refeição</button>
              </div>
              <div style={{ marginTop: 12 }}>
                {meal.foods.map((food, fi) => (
                  <div key={fi} className="food-row">
                    <div className="food-field"><label htmlFor={`food-name-${mi}-${fi}`}>Alimento</label><input id={`food-name-${mi}-${fi}`} placeholder="Alimento" value={food.name} onChange={(e) => updateFood(mi, fi, { name: e.target.value })} /></div>
                    <div className="food-field"><label htmlFor={`food-qty-${mi}-${fi}`}>Quantidade</label><input id={`food-qty-${mi}-${fi}`} type="number" min="0" step="0.1" placeholder="Qtd." value={food.quantity || ''} onChange={(e) => updateFood(mi, fi, { quantity: Number(e.target.value) })} /></div>
                    <div className="food-field"><label htmlFor={`food-unit-${mi}-${fi}`}>Unidade</label><select id={`food-unit-${mi}-${fi}`} value={food.unit} onChange={(e) => updateFood(mi, fi, { unit: e.target.value })}>
                      <option value="g">g</option><option value="ml">ml</option><option value="unidade">unidade</option><option value="colher (sopa)">colher (sopa)</option><option value="colher (chá)">colher (chá)</option><option value="xícara">xícara</option><option value="fatia">fatia</option><option value="porção">porção</option>
                    </select></div>
                    <div className="food-field"><label htmlFor={`food-notes-${mi}-${fi}`}>Observações</label><input id={`food-notes-${mi}-${fi}`} placeholder="Observações (opcional)" value={food.notes ?? ''} onChange={(e) => updateFood(mi, fi, { notes: e.target.value })} /></div>
                    <button type="button" className="btn ghost sm" aria-label="Remover alimento" disabled={meal.foods.length <= 1} onClick={() => updateMeal(mi, { foods: meal.foods.filter((_, j) => j !== fi) })}><Icon name="x" size={16} /></button>
                  </div>
                ))}
                <button type="button" className="btn secondary sm no-print" onClick={() => updateMeal(mi, { foods: [...meal.foods, { name: '', quantity: 0, unit: 'g', notes: '' }] })}>+ Adicionar alimento</button>
              </div>
            </div>
          ))}
          <button type="button" className="btn secondary no-print" onClick={() => setMeals([...meals, newMeal()])}>+ Adicionar refeição</button>
        </div>

        <div className="card no-print" style={{ marginTop: 16 }}>
          <h2>Anexos do plano</h2>
          <p className="sub">Foto ou PDF do plano alimentar (ex.: o plano em PDF ou uma foto da refeição). O aluno vê esses anexos no plano dele.</p>
          {attachError ? <div className="form-error" role="alert">{attachError}</div> : null}
          <label className="attach-drop" htmlFor="plan-attachment">
            <Icon name="paperclip" size={18} />
            <span className="hint">Escolher foto ou PDF (até 10 MB por arquivo)</span>
            <input
              ref={attachInputRef}
              id="plan-attachment"
              type="file"
              accept="image/*,application/pdf"
              multiple
              disabled={uploadingAttachments}
              onChange={(e) => { void handleAttachFiles(e.target.files); e.target.value = '' }}
            />
          </label>
          {pendingFiles.length > 0 ? (
            <div style={{ marginTop: 12 }}>
              {pendingFiles.map((f, i) => (
                <div key={`${f.name}-${i}`} className="attach-pending">
                  <Icon name={f.type.startsWith('image/') ? 'camera' : 'fileText'} size={18} />
                  <div className="grow"><b>{f.name}</b><span>{formatFileSize(f.size)} • será enviado ao criar o plano</span></div>
                  <button type="button" className="btn ghost sm" aria-label="Remover arquivo pendente" onClick={() => setPendingFiles((prev) => prev.filter((_, j) => j !== i))}><Icon name="x" size={16} /></button>
                </div>
              ))}
            </div>
          ) : null}
          {attachments.length > 0 ? (
            <div className="attach-grid">
              {attachments.map((a) => (
                <div key={a.id} className="attach-card">
                  {isImageFile(a) ? (
                    <img src={filesApi.downloadUrl(a.id)} alt={a.title} />
                  ) : (
                    <div className="attach-icon"><Icon name="fileText" size={32} /></div>
                  )}
                  <div className="attach-meta"><b>{a.title}</b><span>{a.fileName} • {formatFileSize(a.size)}</span></div>
                  <div className="attach-actions">
                    <button type="button" className="btn secondary sm" onClick={() => window.open(filesApi.downloadUrl(a.id), '_blank', 'noopener')}>Visualizar</button>
                    <button type="button" className="btn secondary sm" onClick={() => void downloadAttachment(a)}>Baixar</button>
                    <button type="button" className="btn danger-outline sm" onClick={() => void removeAttachment(a)}>Remover</button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {uploadingAttachments ? <p className="hint" style={{ marginTop: 10 }}>Enviando anexos…</p> : null}
        </div>

        <div className="card" style={{ marginTop: 16 }}>
          <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="field"><label htmlFor="guidelines">Orientações gerais</label><textarea id="guidelines" rows={4} value={guidelines} onChange={(e) => setGuidelines(e.target.value)} placeholder="Ex.: beba ao menos 2 L de água por dia; evite ultraprocessados…" /></div>
            <div className="field"><label htmlFor="subs">Substituições permitidas</label><textarea id="subs" rows={3} value={substitutions} onChange={(e) => setSubstitutions(e.target.value)} placeholder="Ex.: arroz branco pode ser substituído por arroz integral na mesma quantidade…" /></div>
          </div>
        </div>

        <div className="btn-row no-print" style={{ marginTop: 16 }}>
          <button type="submit" className="btn" disabled={saving}>{saving ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Criar plano'}</button>
          <button type="button" className="btn secondary" onClick={() => navigate('/planos')}>Cancelar</button>
        </div>
      </form>
    </div>
  )
}
