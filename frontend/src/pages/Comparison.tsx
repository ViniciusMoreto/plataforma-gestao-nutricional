import { Icon } from '../components/Icons'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { assessmentsApi, studentsApi, type Assessment, type CompareResult, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { ChartCard } from '../components/ChartCard'
import { useToast } from '../components/Toast'
import { diffLabel, formatCm, formatDate, formatDensity, formatKg, formatNumber, formatPct, formatRatio, pctChange } from '../lib/format'
import { METRIC_OPTIONS, getMetric } from '../lib/metrics'

export default function Comparison() {
  const [params] = useSearchParams()
  const [students, setStudents] = useState<Student[]>([])
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [studentId, setStudentId] = useState(params.get('studentId') ?? '')
  const [aId, setAId] = useState('')
  const [bId, setBId] = useState('')
  const [result, setResult] = useState<CompareResult | null>(null)
  const [chartMetric, setChartMetric] = useState('weight')
  const [loadingStudents, setLoadingStudents] = useState(true)
  const [loading, setLoading] = useState(false)
  const [notes, setNotes] = useState('')
  const { toast } = useToast()

  useEffect(() => { studentsApi.list().then(setStudents).catch(() => undefined).finally(() => setLoadingStudents(false)) }, [])

  useEffect(() => {
    if (!studentId) { setAssessments([]); return }
    assessmentsApi.list(studentId)
      .then((list) => {
        const sorted = [...list].sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime())
        setAssessments(sorted)
        setAId(sorted[0]?.id ?? '')
        setBId(sorted[sorted.length - 1]?.id ?? '')
        setResult(null)
      })
      .catch((err: Error) => toast(err.message, 'error'))
  }, [studentId, toast])

  const sortedForChart = useMemo(() => [...assessments].sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime()), [assessments])
  const chartData = sortedForChart.map((a) => ({ date: formatDate(a.date), Peso: a.weight ?? null, '% Gordura': a.bodyFatPct ?? null, 'Densidade corporal': a.bodyDensity ?? null }))

  const compare = async () => {
    if (!studentId || !aId || !bId) { toast('Selecione o aluno e as duas avaliações.', 'error'); return }
    if (aId === bId) { toast('Selecione duas avaliações diferentes.', 'error'); return }
    setLoading(true)
    try {
      setResult(await assessmentsApi.compare(studentId, aId, bId))
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível comparar as avaliações.', 'error')
    } finally { setLoading(false) }
  }

  const first = result?.first
  const second = result?.second

  const fmtByUnit = (v: number | null | undefined, unidade: string, indicador: string): string => {
    if (v == null) return '—'
    if (unidade === '%') return formatPct(v)
    if (unidade === 'kg') return formatKg(v)
    if (unidade === 'cm') return formatCm(v)
    if (unidade === 'mm') return `${formatNumber(v, 2)} mm`
    if (unidade === 'cm²') return `${formatNumber(v, 2)} cm²`
    if (unidade === 'kcal') return `${formatNumber(v, 0)} kcal`
    if (unidade === 'g/cm³') return formatDensity(v)
    if (indicador === 'waistHipRatio') return formatRatio(v)
    return formatNumber(v, 2)
  }

  // Tabela completa vinda do backend (todas as circunferências, dobras e
  // composição corporal); sem ela, usa o resumo local de 6 indicadores.
  const rows = first && second ? (
    result?.diferencas?.length
      ? result.diferencas.map((d) => ({
          label: d.rotulo, from: d.de, to: d.para, unit: d.unidade ?? '',
          fmt: (v?: number | null) => fmtByUnit(v, d.unidade ?? '', d.indicador),
        }))
      : [
          { label: 'Peso', from: first.weight, to: second.weight, unit: 'kg', fmt: formatKg },
          { label: 'IMC', from: first.bmi, to: second.bmi, unit: '', fmt: (v?: number | null) => (v == null ? '—' : formatNumber(v, 2)) },
          { label: '% Gordura corporal', from: first.bodyFatPct, to: second.bodyFatPct, unit: '%', fmt: formatPct },
          { label: 'Densidade corporal', from: first.bodyDensity, to: second.bodyDensity, unit: 'g/cm³', fmt: formatDensity },
          { label: 'Massa de gordura', from: first.fatMassKg, to: second.fatMassKg, unit: 'kg', fmt: formatKg },
          { label: 'Cintura', from: first.circumferences?.waist, to: second.circumferences?.waist, unit: 'cm', fmt: formatCm },
          { label: 'RCQ', from: first.waistHipRatio, to: second.waistHipRatio, unit: '', fmt: formatRatio },
        ]
  ) : []

  const metricLabel = METRIC_OPTIONS.find((m) => m.key === chartMetric)?.label ?? 'Medida'
  const metricChartData = sortedForChart.map((a) => ({ date: formatDate(a.date), Medida: getMetric(a, chartMetric) }))

  if (loadingStudents) return <Loading label="Carregando alunos…" />

  return (
    <div>
      <div className="print-only print-header">
        <h1>Comparação de avaliações — NutriGestão</h1>
        <p>{students.find((s) => s.id === studentId)?.name ?? ''}{first && second ? ` • ${formatDate(first.date)} → ${formatDate(second.date)}` : ''}</p>
      </div>
      <div className="page-head no-print">
        <div><h1>Comparação de avaliações</h1><p>Compare duas avaliações quaisquer de um mesmo aluno.</p></div>
        {result ? <button type="button" className="btn secondary" onClick={() => window.print()}><Icon name="printer" size={16} /> Imprimir / Exportar PDF</button> : null}
      </div>

      <div className="card no-print">
        <div className="form-grid cols-3">
          <div className="field"><label htmlFor="student">Aluno</label>
            <select id="student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">Selecionar aluno…</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="a">Avaliação inicial</label>
            <select id="a" value={aId} onChange={(e) => setAId(e.target.value)} disabled={!studentId}>
              {assessments.map((a) => <option key={a.id} value={a.id}>{formatDate(a.date)} — {formatKg(a.weight)}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="b">Avaliação atual</label>
            <select id="b" value={bId} onChange={(e) => setBId(e.target.value)} disabled={!studentId}>
              {assessments.map((a) => <option key={a.id} value={a.id}>{formatDate(a.date)} — {formatKg(a.weight)}</option>)}
            </select>
          </div>
        </div>
        <div className="btn-row" style={{ marginTop: 14 }}>
          <button type="button" className="btn" onClick={compare} disabled={loading || !studentId}>{loading ? 'Comparando…' : 'Comparar'}</button>
        </div>
        {studentId && assessments.length < 2 ? <p style={{ color: 'var(--muted)', marginTop: 10 }}>Este aluno tem menos de 2 avaliações. Registre ao menos duas para comparar.</p> : null}
      </div>

      {!result ? (
        <div className="card" style={{ marginTop: 16 }}><EmptyState icon={<Icon name="trend" />} title="Selecione as avaliações para comparar" description="Escolha um aluno e duas avaliações e clique em Comparar." /></div>
      ) : (
        <div style={{ marginTop: 16 }}>
          <div className="card">
            <h2>Resultado da comparação</h2>
            <p className="sub">{formatDate(first!.date)} → {formatDate(second!.date)}</p>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Medida</th><th>Inicial</th><th>Atual</th><th>Diferença</th><th>Variação %</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const diff = r.from != null && r.to != null ? r.to - r.from : null
                  const pct = pctChange(r.from, r.to)
                  return (
                    <tr key={r.label}>
                      <td><b>{r.label}</b></td>
                      <td>{r.fmt(r.from)}</td><td>{r.fmt(r.to)}</td>
                      <td className={diff != null && diff !== 0 ? (diff > 0 ? 'pos' : 'neg') : ''}>{diffLabel(diff, r.unit)}</td>
                      <td>{pct == null ? '—' : `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table></div>
          </div>

          <div style={{ marginTop: 16 }}>
            <ChartCard title="Evolução ao longo do tempo" subtitle="Todas as avaliações do aluno, em ordem cronológica.">
              <div style={{ height: 208 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#C4E8D6" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} domain={['auto', 'auto']} tickFormatter={(v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })} />
                    <Tooltip formatter={(v, name) => (typeof v === 'number' ? (name === 'Densidade corporal' ? formatDensity(v) : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })) : String(v ?? ''))} />
                    <Line type="monotone" yAxisId="left" dataKey="Peso" stroke="#2E7D5B" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" yAxisId="left" dataKey="% Gordura" stroke="#5EBE97" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" yAxisId="right" dataKey="Densidade corporal" stroke="#174D38" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          <div style={{ marginTop: 16 }}>
            <ChartCard title="Evolução de uma medida" subtitle="Escolha qualquer medida — circunferências, dobras, RCQ, CMB, AMB, AGB — para ver sua evolução.">
              <div className="field no-print" style={{ maxWidth: 320, marginBottom: 12 }}>
                <label htmlFor="metric">Medida</label>
                <select id="metric" value={chartMetric} onChange={(e) => setChartMetric(e.target.value)}>
                  {METRIC_OPTIONS.map((m) => <option key={m.key} value={m.key}>{m.label}{m.unit ? ` (${m.unit})` : ''}</option>)}
                </select>
              </div>
              <p className="sub print-only">Medida: {metricLabel}</p>
              <div style={{ height: 208 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metricChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#C4E8D6" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} domain={['auto', 'auto']} />
                    <Tooltip formatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: chartMetric === 'bodyDensity' ? 4 : 2, minimumFractionDigits: chartMetric === 'bodyDensity' ? 4 : 0 }) : String(v ?? ''))} />
                    <Line type="monotone" dataKey="Medida" name={metricLabel} stroke="#2E7D5B" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <h2>Observações da evolução</h2>
            <p className="sub">Registre a leitura do nutricionista sobre essa evolução. Este texto aparece na impressão.</p>
            <div className="field">
              <label htmlFor="notes">Observações</label>
              <textarea id="notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: redução de gordura corporal com manutenção da massa muscular — evolução positiva…" />
            </div>
            {notes ? <p style={{ whiteSpace: 'pre-wrap', marginTop: 12 }}>{notes}</p> : null}
          </div>
        </div>
      )}
    </div>
  )
}
