import { Icon } from '../components/Icons'
import { useEffect, useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { assessmentsApi, type Assessment } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { ChartCard } from '../components/ChartCard'
import { useToast } from '../components/Toast'
import { diffLabel, formatDate, formatDensity, formatKg, formatRatio } from '../lib/format'
import { METRIC_OPTIONS, getMetric } from '../lib/metrics'

export default function StudentEvolution() {
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [chartMetric, setChartMetric] = useState('weight')
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    assessmentsApi.list()
      .then((a) => setAssessments([...a].sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime())))
      .catch((err: Error) => toast(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [toast])

  const chartData = useMemo(() => [...assessments].sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime()).map((a) => ({
    date: formatDate(a.date), Peso: a.weight ?? null, '% Gordura': a.bodyFatPct ?? null, 'Densidade corporal': a.bodyDensity ?? null,
  })), [assessments])
  const metricLabel = METRIC_OPTIONS.find((m) => m.key === chartMetric)?.label ?? 'Medida'
  const metricChartData = useMemo(() => [...assessments].sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime()).map((a) => ({
    date: formatDate(a.date), Medida: getMetric(a, chartMetric),
  })), [assessments, chartMetric])

  if (loading) return <Loading label="Carregando sua evolução…" />
  const first = [...assessments].sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime())[0]
  const last = [...assessments].sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime()).pop()

  return (
    <div>
      <div className="page-head"><div><h1>Minha Evolução</h1><p>Acompanhe o seu progresso ao longo das avaliações.</p></div></div>
      {assessments.length === 0 ? (
        <div className="card"><EmptyState icon={<Icon name="trend" />} title="Sem dados de evolução" description="Quando houver avaliações registradas, seus gráficos aparecerão aqui." /></div>
      ) : (
        <>
          {first && last && first.id !== last.id ? (
            <div className="grid cols-4" style={{ marginBottom: 16 }}>
              <div className="card stat-card"><span className="label">Peso — variação total</span><div className="value">{diffLabel(last.weight != null && first.weight != null ? last.weight - first.weight : null, 'kg')}</div><div className="hint">{formatDate(first.date)} → {formatDate(last.date)}</div></div>
              <div className="card stat-card"><span className="label">% Gordura — variação</span><div className="value">{diffLabel(last.bodyFatPct != null && first.bodyFatPct != null ? last.bodyFatPct - first.bodyFatPct : null, 'p.p.')}</div><div className="hint">Pontos percentuais</div></div>
              <div className="card stat-card"><span className="label">Densidade corporal — variação</span><div className="value">{diffLabel(last.bodyDensity != null && first.bodyDensity != null ? last.bodyDensity - first.bodyDensity : null, 'g/cm³')}</div><div className="hint">{formatDensity(first.bodyDensity)} → {formatDensity(last.bodyDensity)}</div></div>
              <div className="card stat-card"><span className="label">RCQ — variação</span><div className="value">{diffLabel(last.waistHipRatio != null && first.waistHipRatio != null ? last.waistHipRatio - first.waistHipRatio : null, '')}</div><div className="hint">{formatRatio(first.waistHipRatio)} → {formatRatio(last.waistHipRatio)}</div></div>
            </div>
          ) : null}
          <ChartCard title="Peso, % de gordura e densidade corporal" subtitle={`${assessments.length} avaliação(ões) no período.`}>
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
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Histórico</h3>
            {assessments.map((a) => (
              <div key={a.id} className="list-row"><div className="grow"><b>{formatDate(a.date)}</b><span>Peso {formatKg(a.weight)}{a.bodyFatPct != null ? ` • Gordura ${a.bodyFatPct}%` : ''}{a.bodyDensity != null ? ` • Densidade ${formatDensity(a.bodyDensity)}` : ''}{a.waistHipRatio != null ? ` • RCQ ${formatRatio(a.waistHipRatio)}` : ''}</span></div></div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
