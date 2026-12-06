import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { assessmentsApi, studentsApi, ApiError, type AssessmentInput, type Circumferences, type Skinfolds, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { useToast } from '../components/Toast'
import { bmiCategory, calcBmi, formatCm, formatDensity, formatKg, formatNumber, formatPct, formatRatio } from '../lib/format'
import { calcAge, descreverComposicao, resolverBraco, type EntradasComposicao } from '../lib/composition'

// Circunferências — 20 medidas. Não há mais "braço direito/esquerdo"
 // genérico: só o braço relaxado e o contraído de cada lado.
const CIRC_FIELDS: { key: keyof Circumferences; label: string }[] = [
  { key: 'neck', label: 'Pescoço' }, { key: 'shoulder', label: 'Ombro' },
  { key: 'chest', label: 'Tórax' }, { key: 'waist', label: 'Cintura' },
  { key: 'abdomen', label: 'Abdômen' }, { key: 'hip', label: 'Quadril' },
  { key: 'rightArmRelaxed', label: 'Braço relaxado direito' }, { key: 'leftArmRelaxed', label: 'Braço relaxado esquerdo' },
  { key: 'rightArmFlexed', label: 'Braço contraído direito' }, { key: 'leftArmFlexed', label: 'Braço contraído esquerdo' },
  { key: 'rightForearm', label: 'Antebraço direito' }, { key: 'leftForearm', label: 'Antebraço esquerdo' },
  { key: 'rightWrist', label: 'Punho direito' }, { key: 'leftWrist', label: 'Punho esquerdo' },
  { key: 'rightThigh', label: 'Coxa direita' }, { key: 'leftThigh', label: 'Coxa esquerda' },
  { key: 'rightThighProximal', label: 'Coxa proximal direita' }, { key: 'leftThighProximal', label: 'Coxa proximal esquerda' },
  { key: 'rightCalf', label: 'Panturrilha direita' }, { key: 'leftCalf', label: 'Panturrilha esquerda' },
]
const SKIN_FIELDS: { key: keyof Skinfolds; label: string }[] = [
  { key: 'triceps', label: 'Tríceps' }, { key: 'biceps', label: 'Bíceps' },
  { key: 'subscapular', label: 'Subescapular' }, { key: 'suprailiac', label: 'Suprailíaca' },
  { key: 'abdominal', label: 'Abdominal' }, { key: 'thigh', label: 'Coxa' },
  { key: 'chest', label: 'Peitoral' }, { key: 'axilarMedia', label: 'Axilar média' },
]

function num(v: string): number | null {
  if (v === '' || v === undefined) return null
  const n = Number(String(v).replace(',', '.'))
  return Number.isNaN(n) ? null : n
}

/** Lê um campo do aluno aceitando tanto o formato em inglês quanto em português. */
function campoAluno(s: Student | undefined, en: string, pt: string): string | undefined {
  const raw = s as unknown as Record<string, unknown> | undefined
  const v = raw?.[en] ?? raw?.[pt]
  return typeof v === 'string' ? v : undefined
}

function formatarValorCalculado(valor: number | null, unidade: string): string {
  if (valor === null) return '—'
  if (unidade === '%') return formatPct(valor)
  if (unidade === 'kg') return formatKg(valor)
  if (unidade === 'cm') return formatCm(valor)
  if (unidade === 'mm') return `${formatNumber(valor, 2)} mm`
  if (unidade === 'cm²') return `${formatNumber(valor, 2)} cm²`
  if (unidade === 'kcal') return `${formatNumber(valor, 0)} kcal`
  if (unidade === 'g/cm³') return formatDensity(valor)
  return formatRatio(valor)
}

export default function AssessmentForm() {
  const { id } = useParams<{ id?: string }>()
  const [params] = useSearchParams()
  const isEdit = !!id
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [studentId, setStudentId] = useState(params.get('studentId') ?? '')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  // Manual: % de gordura por bioimpedância (tem prioridade sobre a
  // estimativa por dobras). Massa muscular e água corporal foram removidas
  // da composição corporal e não são mais pedidas aqui.
  const [bodyFatPct, setBodyFatPct] = useState('')
  const [circ, setCirc] = useState<Record<string, string>>({})
  const [skin, setSkin] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState('')
  const { toast } = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    const load = async () => {
      try {
        const s = await studentsApi.list()
        setStudents(s)
        if (id) {
          const a = await assessmentsApi.get(id)
          setStudentId(a.studentId)
          setDate(a.date.slice(0, 10))
          setWeight(a.weight != null ? String(a.weight) : '')
          setHeight(a.height != null ? String(a.height) : '')
          setBodyFatPct(a.bodyFatPct != null && a.gorduraFonte === 'bioimpedancia' ? String(a.bodyFatPct) : '')
          const c: Record<string, string> = {}
          if (a.circumferences) Object.entries(a.circumferences).forEach(([k, v]) => { if (v != null) c[k] = String(v) })
          setCirc(c)
          const sk: Record<string, string> = {}
          if (a.skinfolds) Object.entries(a.skinfolds).forEach(([k, v]) => { if (v != null) sk[k] = String(v) })
          setSkin(sk)
          setNotes(a.notes ?? '')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível carregar os dados.')
      } finally { setLoading(false) }
    }
    load()
  }, [id])

  const bmi = useMemo(() => calcBmi(num(weight), num(height)), [weight, height])

  // --- Cálculo automático da composição corporal, em tempo real ---
  const selectedStudent = students.find((s) => s.id === studentId)
  const sexoAluno = campoAluno(selectedStudent, 'gender', 'sexo')
  const nascAluno = campoAluno(selectedStudent, 'birthDate', 'dataNascimento')
  const idadeAluno = calcAge(nascAluno, date)

  const circNums = useMemo(() => {
    const o: Circumferences = {}
    CIRC_FIELDS.forEach(({ key }) => { const v = num(circ[key] ?? ''); if (v !== null) o[key] = v })
    return o
  }, [circ])
  const skinNums = useMemo(() => {
    const o: Skinfolds = {}
    SKIN_FIELDS.forEach(({ key }) => { const v = num(skin[key] ?? ''); if (v !== null) o[key] = v })
    return o
  }, [skin])

  const entradasCalc: EntradasComposicao = useMemo(() => ({
    pesoKg: num(weight),
    alturaCm: num(height),
    idade: idadeAluno,
    sexo: sexoAluno,
    cintura: circNums.waist ?? null,
    quadril: circNums.hip ?? null,
    bracoDireito: resolverBraco(circNums, 'direito'),
    bracoEsquerdo: resolverBraco(circNums, 'esquerdo'),
    dobras: skinNums,
    percentualGorduraManual: num(bodyFatPct),
  }), [weight, height, idadeAluno, sexoAluno, circNums, skinNums, bodyFatPct])

  const linhasCalc = useMemo(() => descreverComposicao(entradasCalc), [entradasCalc])
  const calculadosProntos = linhasCalc.filter((l) => l.valor !== null).length

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!studentId) { setError('Selecione o aluno.'); return }
    if (!date) { setError('Informe a data da avaliação.'); return }
    const w = num(weight)
    if (w === null || w <= 0 || w > 400) { setError('Informe um peso válido (kg).'); return }
    // Altura OBRIGATÓRIA: o backend dá 400 sem ela (IMC e TMB dependem
    // da altura) — sem altura a avaliação não pode ser salva.
    const h = num(height)
    if (h === null || h <= 0 || h > 250) { setError('Informe uma altura válida (cm). A altura é obrigatória para calcular o IMC e a TMB.'); return }
    // Circunferências e dobras: envia null nos campos vazios para que, na
    // edição, limpar um valor realmente o apague (omitir manteria o antigo).
    const circumferences: Circumferences = {}
    CIRC_FIELDS.forEach(({ key }) => { circumferences[key] = num(circ[key] ?? '') })
    const skinfolds: Skinfolds = {}
    SKIN_FIELDS.forEach(({ key }) => { skinfolds[key] = num(skin[key] ?? '') })
    // A composição corporal é calculada no servidor a partir dos dados
    // brutos; enviamos apenas o valor manual (bioimpedância). Os calculados
    // (inclusive a densidade corporal) não são digitados. Na edição,
    // limpar o % manual envia null para voltar à estimativa por dobras.
    const payload: AssessmentInput = {
      studentId, date, weight: w, height: h,
      bmi: bmi ?? undefined,
      bodyFatPct: isEdit ? num(bodyFatPct) : (num(bodyFatPct) ?? undefined),
      circumferences, skinfolds, notes: notes.trim() || undefined,
    }
    setSaving(true)
    try {
      if (isEdit && id) {
        await assessmentsApi.update(id, payload)
        toast('Avaliação atualizada com sucesso.', 'success')
      } else {
        await assessmentsApi.create(payload)
        toast('Avaliação registrada com sucesso.', 'success')
      }
      navigate(`/alunos/${studentId}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar a avaliação.')
    } finally { setSaving(false) }
  }

  if (loading) return <Loading label="Carregando avaliação…" />

  const numField = (label: string, value: string, onChange: (v: string) => void, unit: string, fieldId: string, step = '0.1', required = false) => (
    <div className="field" key={fieldId}>
      <label htmlFor={fieldId}>{unit ? `${label} (${unit})` : label}{required ? <span className="req"> *</span> : null}</label>
      <input id={fieldId} type="number" inputMode="decimal" step={step} min="0" value={value} onChange={(e) => onChange(e.target.value)} placeholder="—" required={required} />
    </div>
  )

  return (
    <div>
      <div className="page-head">
        <div><h1>{isEdit ? 'Editar avaliação' : 'Nova avaliação'}</h1><p>Preencha as medidas do aluno. O IMC e a composição corporal são calculados automaticamente.</p></div>
        <button type="button" className="btn secondary no-print" onClick={() => navigate(-1)}>Voltar</button>
      </div>

      {error ? <div className="form-error" role="alert">{error}</div> : null}

      <form onSubmit={submit} noValidate>
        <details className="section" open>
          <summary>Dados gerais</summary>
          <div className="form-grid cols-3">
            <div className="field">
              <label htmlFor="student">Aluno <span className="req">*</span></label>
              <select id="student" value={studentId} onChange={(e) => setStudentId(e.target.value)} required disabled={isEdit}>
                <option value="">Selecionar aluno…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="date">Data da avaliação <span className="req">*</span></label><input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
            {numField('Peso', weight, setWeight, 'kg', 'weight', '0.1', true)}
            {numField('Altura', height, setHeight, 'cm', 'height', '0.1', true)}
          </div>
          <div className="card" style={{ marginTop: 14, background: 'var(--accent-soft)' }}>
            <b>IMC calculado: {bmi ? `${bmi.toFixed(1)} kg/m² — ${bmiCategory(bmi)}` : 'informe peso e altura para calcular'}</b>
            {idadeAluno !== null ? <span style={{ color: 'var(--muted)' }}> • Idade na avaliação: {idadeAluno} anos</span> : null}
          </div>
        </details>

        <details className="section" open>
          <summary>Circunferências (cm) — 20 medidas</summary>
          <div className="form-grid cols-4">
            {CIRC_FIELDS.map(({ key, label }) => numField(label, circ[key] ?? '', (v) => setCirc({ ...circ, [key]: v }), 'cm', `circ-${key}`))}
          </div>
        </details>

        <details className="section">
          <summary>Dobras cutâneas (mm) — 8 medidas</summary>
          <div className="form-grid cols-4">
            {SKIN_FIELDS.map(({ key, label }) => numField(label, skin[key] ?? '', (v) => setSkin({ ...skin, [key]: v }), 'mm', `skin-${key}`))}
          </div>
        </details>

        <details className="section" open>
          <summary>Composição corporal — calculada automaticamente</summary>
          <p className="sub">Os valores abaixo são calculados na hora, conforme você preenche as medidas, e salvos com a avaliação. Não é preciso digitá-los.</p>
          <div className="form-grid cols-3">
            <div className="field">
              <label htmlFor="bf">% de gordura corporal — bioimpedância (%)</label>
              <input id="bf" type="number" inputMode="decimal" step="0.1" min="0" value={bodyFatPct} onChange={(e) => setBodyFatPct(e.target.value)} placeholder="—" />
              <span className="hint">Opcional. Se informado, este valor manual tem prioridade sobre a estimativa por dobras cutâneas.</span>
            </div>
          </div>

          <div className="card" style={{ marginTop: 16, background: 'var(--accent-soft)' }}>
            <h3 style={{ marginTop: 0 }}>Valores calculados em tempo real</h3>
            <p className="sub">{calculadosProntos} de {linhasCalc.length} indicadores calculados com os dados informados até agora.</p>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Indicador</th><th>Valor calculado</th><th>Fórmula</th><th>Origem</th></tr></thead>
              <tbody>
                {linhasCalc.map((linha) => (
                  <tr key={linha.chave}>
                    <td><b>{linha.rotulo}</b></td>
                    <td>
                      {linha.valor !== null ? (
                        <b>{formatarValorCalculado(linha.valor, linha.unidade)}</b>
                      ) : (
                        <span style={{ color: 'var(--muted)' }}>Aguardando dados</span>
                      )}
                      {linha.valor === null && linha.faltando.length > 0 ? (
                        <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>Falta: {linha.faltando.join('; ')}</div>
                      ) : null}
                    </td>
                    <td style={{ fontSize: 13 }}>{linha.formula}</td>
                    <td>
                      <span className={`badge ${linha.origem === 'automático' ? 'green' : linha.origem === 'manual' ? 'amber' : 'gray'}`}>{linha.origem}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <p className="sub" style={{ marginTop: 10, marginBottom: 0 }}>
              % de gordura por Jackson &amp; Pollock (7 dobras quando completas, senão 3 dobras) + Siri. A estimativa por dobras é uma
              estimativa e não substitui métodos de referência. Para sexo "Outro" não há equação aplicável — informe o % de gordura manual.
            </p>
          </div>
        </details>

        <details className="section" open>
          <summary>Observações</summary>
          <div className="field"><label htmlFor="notes">Observações da avaliação</label><textarea id="notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: aluno relatou melhora na disposição; manter treino atual…" /></div>
        </details>

        <div className="btn-row">
          <button type="submit" className="btn" disabled={saving}>{saving ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Registrar avaliação'}</button>
          <button type="button" className="btn secondary" onClick={() => navigate(-1)}>Cancelar</button>
        </div>
      </form>
    </div>
  )
}
