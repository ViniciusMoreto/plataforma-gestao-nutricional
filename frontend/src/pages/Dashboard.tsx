import { Icon } from '../components/Icons'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { dashboardApi, type DashboardData } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { StatCard } from '../components/StatCard'
import { ChartCard } from '../components/ChartCard'
import { useToast } from '../components/Toast'
import { formatDate, formatKg, formatMonthLabel } from '../lib/format'

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { toast } = useToast()

  useEffect(() => {
    dashboardApi.get()
      .then(setData)
      .catch((err: Error) => setError(err.message || 'Não foi possível carregar o painel.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <Loading label="Carregando painel…" />
  if (error || !data) {
    return (
      <div className="card">
        <EmptyState icon={<Icon name="alert" />} title="Não foi possível carregar o painel" description={error} action={<button type="button" className="btn" onClick={() => window.location.reload()}>Tentar novamente</button>} />
      </div>
    )
  }

  const chartData = (data.assessmentsByMonth ?? []).map((m) => ({ name: formatMonthLabel(m.month), Avaliações: m.count }))

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Visão geral da sua consultoria nutricional.</p>
        </div>
        <div className="btn-row">
          <Link className="btn secondary" to="/alunos">Novo aluno</Link>
          <Link className="btn" to="/avaliacoes/nova">+ Nova avaliação</Link>
        </div>
      </div>

      <div className="grid cols-4">
        <StatCard label="Total de alunos" value={String(data.totalStudents)} hint="Alunos cadastrados" icon={<Icon name="users" />} />
        <StatCard label="Alunos ativos" value={String(data.activeStudents)} hint="Em acompanhamento" icon={<Icon name="checkCircle" />} />
        <StatCard label="Alunos inativos" value={String(data.inactiveStudents)} hint="Sem acompanhamento ativo" icon={<Icon name="pause" />} />
        <StatCard label="Avaliações" value={String(data.totalAssessments)} hint="Avaliações registradas" icon={<Icon name="ruler" />} />
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <ChartCard title="Avaliações por mês" subtitle="Quantidade de avaliações realizadas em cada mês.">
          {chartData.length === 0 ? (
            <EmptyState icon={<Icon name="chart" />} title="Sem avaliações ainda" description="Quando você registrar avaliações, o gráfico aparecerá aqui." />
          ) : (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#C4E8D6" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="Avaliações" fill="#2E7D5B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <div className="card">
          <h3>Avaliações recentes</h3>
          <p className="sub">Últimas avaliações registradas.</p>
          {(data.recentAssessments ?? []).length === 0 ? (
            <EmptyState icon={<Icon name="ruler" />} title="Nenhuma avaliação registrada" description="Registre a primeira avaliação de um aluno para vê-la aqui." action={<Link className="btn" to="/avaliacoes/nova">Nova avaliação</Link>} />
          ) : (
            (data.recentAssessments ?? []).slice(0, 6).map((a) => (
              <div key={a.id} className="list-row">
                <div className="grow">
                  <b>{a.studentName ?? 'Aluno'}</b>
                  <span>{formatDate(a.date)}{a.weight ? ` • ${formatKg(a.weight)}` : ''}</span>
                </div>
                <Link className="btn secondary sm" to={`/alunos/${a.studentId}`}>Ver aluno</Link>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Alunos sem avaliação há 60+ dias</h3>
        <p className="sub">Alunos ativos que precisam de uma nova avaliação.</p>
        {(data.studentsWithoutAssessment ?? []).length === 0 ? (
          <EmptyState icon={<Icon name="checkCircle" />} title="Tudo em dia" description="Nenhum aluno ativo está há mais de 60 dias sem avaliação." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Aluno</th><th>Última avaliação</th><th></th></tr></thead>
              <tbody>
                {data.studentsWithoutAssessment.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.name}</b><br /><span style={{ color: 'var(--muted)', fontSize: 13 }}>{s.email}</span></td>
                    <td>{s.lastAssessmentAt ? formatDate(s.lastAssessmentAt) : 'Nunca avaliado'}</td>
                    <td style={{ textAlign: 'right' }}>
                      <Link className="btn sm" to={`/avaliacoes/nova?studentId=${s.id}`}>Nova avaliação</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
