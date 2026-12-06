import { Icon } from '../components/Icons'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { mealPlansApi, studentsApi, ApiError, type Meal, type MealPlanInput, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { useToast } from '../components/Toast'
import { formatDate } from '../lib/format'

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
      if (isEdit && id) { await mealPlansApi.update(id, payload); toast('Plano atualizado com sucesso.', 'success') }
      else { await mealPlansApi.create(payload); toast('Plano alimentar criado com sucesso.', 'success') }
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
              <div className="form-grid" style={{ gridTemplateColumns: '2fr 1fr auto' }}>
                <div className="field"><label htmlFor={`meal-name-${mi}`}>Refeição</label><input id={`meal-name-${mi}`} value={meal.name} onChange={(e) => updateMeal(mi, { name: e.target.value })} placeholder="Ex.: Café da manhã" /></div>
                <div className="field"><label htmlFor={`meal-time-${mi}`}>Horário</label><input id={`meal-time-${mi}`} type="time" value={meal.time} onChange={(e) => updateMeal(mi, { time: e.target.value })} /></div>
                <button type="button" className="btn danger-outline sm" style={{ alignSelf: 'end' }} disabled={meals.length <= 1} onClick={() => setMeals(meals.filter((_, i) => i !== mi))}>Remover refeição</button>
              </div>
              <div style={{ marginTop: 12 }}>
                {meal.foods.map((food, fi) => (
                  <div key={fi} className="food-row">
                    <input aria-label="Alimento" placeholder="Alimento" value={food.name} onChange={(e) => updateFood(mi, fi, { name: e.target.value })} />
                    <input aria-label="Quantidade" type="number" min="0" step="0.1" placeholder="Qtd." value={food.quantity || ''} onChange={(e) => updateFood(mi, fi, { quantity: Number(e.target.value) })} />
                    <select aria-label="Unidade" value={food.unit} onChange={(e) => updateFood(mi, fi, { unit: e.target.value })}>
                      <option value="g">g</option><option value="ml">ml</option><option value="unidade">unidade</option><option value="colher (sopa)">colher (sopa)</option><option value="colher (chá)">colher (chá)</option><option value="xícara">xícara</option><option value="fatia">fatia</option><option value="porção">porção</option>
                    </select>
                    <input aria-label="Observações do alimento" placeholder="Observações (opcional)" value={food.notes ?? ''} onChange={(e) => updateFood(mi, fi, { notes: e.target.value })} />
                    <button type="button" className="btn ghost sm" aria-label="Remover alimento" disabled={meal.foods.length <= 1} onClick={() => updateMeal(mi, { foods: meal.foods.filter((_, j) => j !== fi) })}><Icon name="x" size={16} /></button>
                  </div>
                ))}
                <button type="button" className="btn secondary sm no-print" onClick={() => updateMeal(mi, { foods: [...meal.foods, { name: '', quantity: 0, unit: 'g', notes: '' }] })}>+ Adicionar alimento</button>
              </div>
            </div>
          ))}
          <button type="button" className="btn secondary no-print" onClick={() => setMeals([...meals, newMeal()])}>+ Adicionar refeição</button>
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
