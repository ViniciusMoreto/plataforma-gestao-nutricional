import { Icon } from '../components/Icons'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { assessmentsApi, filesApi, mealPlansApi, studentsApi, type Assessment, type FileItem, type MealPlan, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { StatCard } from '../components/StatCard'
import { useAuth } from '../lib/auth'
import { useToast } from '../components/Toast'
import { bmiCategory, calcBmi, formatDate, formatKg, formatPct } from '../lib/format'

export default function StudentHome() {
  const { user } = useAuth()
  const [student, setStudent] = useState<Student | null>(null)
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [plans, setPlans] = useState<MealPlan[]>([])
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    Promise.all([studentsApi.getMe(), assessmentsApi.list(), mealPlansApi.list(), filesApi.list()])
      .then(([s, a, p, f]) => { setStudent(s); setAssessments(a); setPlans(p); setFiles(f) })
      .catch((err: Error) => toast(err.message || 'Não foi possível carregar seus dados.', 'error'))
      .finally(() => setLoading(false))
  }, [toast])

  if (loading) return <Loading label="Carregando sua área…" />
  if (!student) return <div className="card"><EmptyState icon={<Icon name="user" />} title="Perfil não encontrado" description="Não conseguimos carregar o seu perfil. Tente entrar novamente." /></div>

  const sorted = [...assessments].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  const last = sorted[sorted.length - 1]
  const bmi = last ? (last.bmi ?? calcBmi(last.weight, last.height)) : null
  const activePlan = plans.find((p) => p.status === 'ACTIVE')

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Olá, {user?.name?.split(' ')[0] ?? student.name.split(' ')[0]}</h1>
          <p>Bem-vindo(a) à sua área de acompanhamento nutricional.</p>
        </div>
      </div>

      <div className="grid cols-4">
        <StatCard label="Último peso" value={formatKg(last?.weight)} hint={last ? `Avaliação de ${formatDate(last.date)}` : 'Sem avaliações'} icon={<Icon name="scale" />} />
        <StatCard label="IMC" value={bmi ? bmi.toFixed(1) : '—'} hint={bmiCategory(bmi)} icon={<Icon name="ruler" />} />
        <StatCard label="% Gordura" value={formatPct(last?.bodyFatPct)} hint="Última avaliação" icon={<Icon name="chart" />} />
        <StatCard label="Avaliações" value={String(assessments.length)} hint="Total registradas" icon={<Icon name="clipboard" />} />
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>Última avaliação</h3>
          {last ? (
            <>
              <p className="sub">{formatDate(last.date)} • Peso {formatKg(last.weight)} • IMC {bmi ? bmi.toFixed(1) : '—'} • Gordura {formatPct(last.bodyFatPct)}</p>
              <div className="btn-row"><Link className="btn secondary" to="/aluno/avaliacoes">Ver todas as avaliações</Link><Link className="btn secondary" to="/aluno/evolucao">Ver evolução</Link></div>
            </>
          ) : (
            <EmptyState icon={<Icon name="ruler" />} title="Nenhuma avaliação ainda" description="Sua primeira avaliação aparecerá aqui assim que for registrada pelo seu nutricionista." />
          )}
        </div>

        <div className="card">
          <h3>Plano alimentar ativo</h3>
          {activePlan ? (
            <>
              <p className="sub">{activePlan.title} • {activePlan.meals.length} refeições{activePlan.validUntil ? ` • válido até ${formatDate(activePlan.validUntil)}` : ''}</p>
              <div className="btn-row"><Link className="btn" to="/aluno/plano">Ver meu plano</Link></div>
            </>
          ) : (
            <EmptyState icon={<Icon name="meal" />} title="Nenhum plano ativo" description="Quando seu nutricionista publicar um plano alimentar, ele aparecerá aqui." />
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Documentos recentes</h3>
        {files.length === 0 ? (
          <EmptyState icon={<Icon name="folder" />} title="Nenhum documento" description="Exames e documentos enviados pelo seu nutricionista aparecerão aqui." />
        ) : (
          files.slice(0, 5).map((f) => (
            <div key={f.id} className="list-row">
              <div className="grow"><b>{f.title}</b><span>{f.category} • {f.type} • {formatDate(f.createdAt)}</span></div>
              <Link className="btn secondary sm" to="/aluno/documentos">Abrir</Link>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
