import { Icon } from '../components/Icons'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { studentsApi, assessmentsApi, mealPlansApi, filesApi, type Student, type Assessment, type MealPlan, type FileItem } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { ChartCard } from '../components/ChartCard'
import { useToast } from '../components/Toast'
import { bmiCategory, calcBmi, formatDate, formatDensity, formatKg, formatNumber, formatPct, formatRatio } from '../lib/format'
import { METRIC_OPTIONS, getMetric } from '../lib/metrics'

type Tab = 'overview' | 'personal' | 'assessments' | 'evolution' | 'plan' | 'files' | 'history'

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'personal', label: 'Dados pessoais' },
  { id: 'assessments', label: 'Avaliações' },
  { id: 'evolution', label: 'Evolução' },
  { id: 'plan', label: 'Plano alimentar' },
  { id: 'files', label: 'Fotos e documentos' },
  { id: 'history', label: 'Histórico' },
]

export default function StudentProfile() {
  const { id } = useParams<{ id: string }>()
  const [tab, setTab] = useState<Tab>('overview')
  const [student, setStudent] = useState<Student | null>(null)
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [chartMetric, setChartMetric] = useState('weight')
  const [plans, setPlans] = useState<MealPlan[]>([])
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    if (!id) return
    Promise.all([studentsApi.get(id), assessmentsApi.list(id), mealPlansApi.list(id), filesApi.list(id)])
      .then(([s, a, p, f]) => { setStudent(s); setAssessments(a); setPlans(p); setFiles(f) })
      .catch((err: Error) => toast(err.message || 'Não foi possível carregar o aluno.', 'error'))
      .finally(() => setLoading(false))
  }, [id, toast])

  if (loading) return <Loading label="Carregando perfil do aluno…" />
  if (!student) return <div className="card"><EmptyState icon={<Icon name="user" />} title="Aluno não encontrado" description="O aluno pode ter sido excluído." action={<Link className="btn" to="/alunos">Voltar para alunos</Link>} /></div>

  const sorted = [...assessments].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  const last = sorted[sorted.length - 1]
  const first = sorted[0]
  const bmi = last ? (last.bmi ?? calcBmi(last.weight, last.height)) : null
  const activePlan = plans.find((p) => p.status === 'ACTIVE')
  const chartData = sorted.map((a) => ({ date: formatDate(a.date), Peso: a.weight ?? null, Gordura: a.bodyFatPct ?? null }))

  return (
    <div>
      <div className="page-head">
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <span className="avatar lg" aria-hidden="true">{student.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')}</span>
          <div>
            <h1>{student.name}</h1>
            <p>{student.email}{student.phone ? ` • ${student.phone}` : ''} • <span className={`badge ${student.active ? 'green' : 'gray'}`}>{student.active ? 'Ativo' : 'Inativo'}</span></p>
          </div>
        </div>
        <div className="btn-row">
          <button type="button" className="btn secondary" onClick={() => navigate(`/comparacao?studentId=${student.id}`)}>Comparar avaliações</button>
          <Link className="btn" to={`/avaliacoes/nova?studentId=${student.id}`}>+ Nova avaliação</Link>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <div>
          <div className="grid cols-4">
            <div className="card stat-card"><span className="label">Último peso</span><div className="value">{formatKg(last?.weight)}</div><div className="hint">{last ? formatDate(last.date) : 'Sem avaliações'}</div></div>
            <div className="card stat-card"><span className="label">IMC</span><div className="value">{bmi ? bmi.toFixed(1) : '—'}</div><div className="hint">{bmiCategory(bmi)}</div></div>
            <div className="card stat-card"><span className="label">% Gordura</span><div className="value">{formatPct(last?.bodyFatPct)}</div><div className="hint">Última avaliação</div></div>
            <div className="card stat-card"><span className="label">Densidade corporal</span><div className="value" style={{ fontSize: 20 }}>{formatDensity(last?.bodyDensity)}</div><div className="hint">Última avaliação</div></div>
            <div className="card stat-card"><span className="label">RCQ</span><div className="value">{formatRatio(last?.waistHipRatio)}</div><div className="hint">Última avaliação</div></div>
          </div>
          {last ? (
            <div className="card" style={{ marginTop: 16 }}>
              <h3>Última avaliação — composição corporal</h3>
              <p className="sub">Valores calculados automaticamente a partir das medidas da avaliação{last.gorduraFonte === 'jackson-pollock' ? ' (% de gordura estimado por Jackson & Pollock + Siri)' : last.gorduraFonte === 'bioimpedancia' ? ' (% de gordura manual, por bioimpedância)' : ''}.</p>
              <div className="kv">
                <div className="item"><div className="k">% Massa magra</div><div className="v">{formatPct(last.leanMassPct)}</div></div>
                <div className="item"><div className="k">Soma das dobras</div><div className="v">{last.skinfoldSum != null ? `${formatNumber(last.skinfoldSum, 2)} mm` : '—'}</div></div>
                <div className="item"><div className="k">Média dos CMB</div><div className="v">{last.cmbAvg != null ? `${formatNumber(last.cmbAvg, 2)} cm` : '—'}</div></div>
                <div className="item"><div className="k">Média dos AMB</div><div className="v">{last.ambAvg != null ? `${formatNumber(last.ambAvg, 2)} cm²` : '—'}</div></div>
                <div className="item"><div className="k">Média dos AGB</div><div className="v">{last.agbAvg != null ? `${formatNumber(last.agbAvg, 2)} cm²` : '—'}</div></div>
                <div className="item"><div className="k">Densidade corporal</div><div className="v">{formatDensity(last.bodyDensity)}</div></div>
                <div className="item"><div className="k">Braço relaxado direito</div><div className="v">{last.circumferences?.rightArmRelaxed != null ? `${formatNumber(last.circumferences.rightArmRelaxed, 2)} cm` : '—'}</div></div>
                <div className="item"><div className="k">Punho direito</div><div className="v">{last.circumferences?.rightWrist != null ? `${formatNumber(last.circumferences.rightWrist, 2)} cm` : '—'}</div></div>
                <div className="item"><div className="k">Coxa proximal direita</div><div className="v">{last.circumferences?.rightThighProximal != null ? `${formatNumber(last.circumferences.rightThighProximal, 2)} cm` : '—'}</div></div>
              </div>
            </div>
          ) : null}
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Objetivo</h3><p className="sub">{student.goal ?? 'Objetivo não informado.'}</p>
            {student.notes ? <><h3>Observações</h3><p style={{ whiteSpace: 'pre-wrap' }}>{student.notes}</p></> : null}
            <div className="btn-row" style={{ marginTop: 12 }}>
              <Link className="btn secondary" to="/alunos">Voltar para alunos</Link>
              {activePlan ? <Link className="btn secondary" to={`/planos/${activePlan.id}/editar`}>Ver plano ativo</Link> : <Link className="btn secondary" to={`/planos/novo?studentId=${student.id}`}>Criar plano alimentar</Link>}
            </div>
          </div>
        </div>
      )}

      {tab === 'personal' && (
        <div className="card">
          <h2>Dados pessoais</h2>
          <p className="sub">Para alterar estes dados, edite o aluno na lista de alunos.</p>
          <div className="kv">
            <div className="item"><div className="k">Nome</div><div className="v">{student.name}</div></div>
            <div className="item"><div className="k">E-mail</div><div className="v" style={{ fontSize: 14, wordBreak: 'break-all' }}>{student.email}</div></div>
            <div className="item"><div className="k">Telefone</div><div className="v">{student.phone ?? '—'}</div></div>
            <div className="item"><div className="k">Nascimento</div><div className="v">{formatDate(student.birthDate)}</div></div>
            <div className="item"><div className="k">Sexo</div><div className="v">{student.gender ?? '—'}</div></div>
            <div className="item"><div className="k">Cadastro</div><div className="v">{formatDate(student.createdAt)}</div></div>
          </div>
          <div className="btn-row" style={{ marginTop: 16 }}><Link className="btn" to="/alunos">Editar dados do aluno</Link></div>
        </div>
      )}

      {tab === 'assessments' && (
        <div className="card">
          <h2>Avaliações ({assessments.length})</h2>
          {assessments.length === 0 ? (
            <EmptyState icon={<Icon name="ruler" />} title="Nenhuma avaliação" description="Registre a primeira avaliação deste aluno." action={<Link className="btn" to={`/avaliacoes/nova?studentId=${student.id}`}>Nova avaliação</Link>} />
          ) : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Data</th><th>Peso</th><th>IMC</th><th>% Gordura</th><th>RCQ</th><th></th></tr></thead>
              <tbody>{[...assessments].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((a) => (
                <tr key={a.id}><td>{formatDate(a.date)}</td><td>{formatKg(a.weight)}</td><td>{a.bmi ?? calcBmi(a.weight, a.height)?.toFixed(1) ?? '—'}</td><td>{formatPct(a.bodyFatPct)}</td><td>{formatRatio(a.waistHipRatio)}</td>
                <td style={{ textAlign: 'right' }}><Link className="btn secondary sm" to={`/avaliacoes/${a.id}/editar`}>Editar</Link></td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {tab === 'evolution' && (
        <>
        <ChartCard title="Evolução do peso e da gordura corporal" subtitle={sorted.length < 2 ? 'São necessárias ao menos 2 avaliações para traçar a evolução.' : `${sorted.length} avaliações no período.`}>
          {sorted.length === 0 ? <EmptyState icon={<Icon name="trend" />} title="Sem dados de evolução" description="Registre avaliações para acompanhar a evolução." /> : (
            <div style={{ height: 208 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#C4E8D6" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="Peso" stroke="#2E7D5B" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Gordura" stroke="#5EBE97" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          {first && last && first.id !== last.id ? (
            <p style={{ color: 'var(--muted)', fontSize: 14 }}>Primeira avaliação: {formatDate(first.date)} ({formatKg(first.weight)}) → última: {formatDate(last.date)} ({formatKg(last.weight)}).</p>
          ) : null}
        </ChartCard>
        <ChartCard title="Evolução de uma medida" subtitle="Escolha qualquer medida — circunferências, dobras, RCQ, CMB, AMB, AGB — para ver sua evolução.">
          <div className="field no-print" style={{ maxWidth: 320, marginBottom: 12 }}>
            <label htmlFor="metric">Medida</label>
            <select id="metric" value={chartMetric} onChange={(e) => setChartMetric(e.target.value)}>
              {METRIC_OPTIONS.map((m) => <option key={m.key} value={m.key}>{m.label}{m.unit ? ` (${m.unit})` : ''}</option>)}
            </select>
          </div>
          <p className="sub print-only">Medida: {METRIC_OPTIONS.find((m) => m.key === chartMetric)?.label ?? ''}</p>
          {sorted.length === 0 ? <EmptyState icon={<Icon name="trend" />} title="Sem dados de evolução" description="Registre avaliações para acompanhar a evolução." /> : (
            <div style={{ height: 208 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sorted.map((a) => ({ date: formatDate(a.date), Medida: getMetric(a, chartMetric) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#C4E8D6" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} domain={['auto', 'auto']} />
                  <Tooltip formatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: chartMetric === 'bodyDensity' ? 4 : 2, minimumFractionDigits: chartMetric === 'bodyDensity' ? 4 : 0 }) : String(v ?? ''))} />
                  <Line type="monotone" dataKey="Medida" name={METRIC_OPTIONS.find((m) => m.key === chartMetric)?.label ?? 'Medida'} stroke="#2E7D5B" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
        </>
      )}

      {tab === 'plan' && (
        <div className="card">
          <h2>Plano alimentar</h2>
          {plans.length === 0 ? (
            <EmptyState icon={<Icon name="meal" />} title="Nenhum plano alimentar" description="Crie um plano alimentar para este aluno." action={<Link className="btn" to={`/planos/novo?studentId=${student.id}`}>Criar plano</Link>} />
          ) : (
            plans.map((p) => (
              <div key={p.id} className="list-row">
                <div className="grow"><b>{p.title}</b><span>{p.validUntil ? `Válido até ${formatDate(p.validUntil)}` : 'Sem validade definida'} • {p.meals.length} refeições</span></div>
                <span className={`badge ${p.status === 'ACTIVE' ? 'green' : 'gray'}`}>{p.status === 'ACTIVE' ? 'Ativo' : p.status === 'DRAFT' ? 'Rascunho' : 'Arquivado'}</span>
                <Link className="btn secondary sm" to={`/planos/${p.id}/editar`}>Abrir</Link>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'files' && (
        <div className="card">
          <h2>Fotos e documentos ({files.length})</h2>
          {files.length === 0 ? (
            <EmptyState icon={<Icon name="folder" />} title="Nenhum arquivo" description="Envie fotos e documentos na página de Arquivos." action={<Link className="btn" to="/arquivos">Ir para Arquivos</Link>} />
          ) : (
            files.map((f) => (
              <div key={f.id} className="list-row">
                <div className="grow"><b>{f.title}</b><span>{f.category} • {f.type} • {formatDate(f.createdAt)}</span></div>
                <span className="badge">{f.fileName}</span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="card">
          <h2>Histórico</h2>
          <p className="sub">Linha do tempo das avaliações e dos planos do aluno.</p>
          {assessments.length === 0 && plans.length === 0 ? (
            <EmptyState icon={<Icon name="clock" />} title="Sem histórico" description="Avaliações e planos aparecerão aqui em ordem cronológica." />
          ) : (
            [...assessments.map((a) => ({ date: a.date, label: `Avaliação — ${formatKg(a.weight)}${a.bodyFatPct ? ` • ${formatPct(a.bodyFatPct)} de gordura` : ''}`, key: `a-${a.id}` })),
              ...plans.map((p) => ({ date: p.createdAt, label: `Plano alimentar criado — ${p.title}`, key: `p-${p.id}` }))]
              .sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime())
              .map((h) => (
                <div key={h.key} className="list-row"><span aria-hidden="true">•</span><div className="grow"><b>{h.label}</b><span>{formatDate(h.date)}</span></div></div>
              ))
          )}
        </div>
      )}
    </div>
  )
}
