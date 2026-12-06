import { Icon } from '../components/Icons'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { assessmentsApi, studentsApi, type Assessment, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { ConfirmModal } from '../components/ConfirmModal'
import { useToast } from '../components/Toast'
import { calcBmi, formatDate, formatDensity, formatKg, formatPct, formatRatio } from '../lib/format'

export default function Assessments() {
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [studentFilter, setStudentFilter] = useState('')
  const [toDelete, setToDelete] = useState<Assessment | null>(null)
  const [deleting, setDeleting] = useState(false)
  const { toast } = useToast()

  const load = async () => {
    setLoading(true)
    try {
      const [a, s] = await Promise.all([assessmentsApi.list(), studentsApi.list()])
      setAssessments(a); setStudents(s)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível carregar as avaliações.', 'error')
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const list = studentFilter ? assessments.filter((a) => a.studentId === studentFilter) : assessments
    return [...list].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [assessments, studentFilter])

  const studentName = (a: Assessment) => a.studentName ?? students.find((s) => s.id === a.studentId)?.name ?? 'Aluno'

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await assessmentsApi.remove(toDelete.id)
      toast('Avaliação excluída.', 'success')
      setToDelete(null)
      await load()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível excluir a avaliação.', 'error')
    } finally { setDeleting(false) }
  }

  if (loading) return <Loading label="Carregando avaliações…" />

  return (
    <div>
      <div className="page-head">
        <div><h1>Avaliações</h1><p>{assessments.length} avaliação(ões) registrada(s).</p></div>
        <Link className="btn" to="/avaliacoes/nova">+ Nova avaliação</Link>
      </div>

      <div className="toolbar">
        <select className="input" aria-label="Filtrar por aluno" value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)}>
          <option value="">Todos os alunos</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <EmptyState icon={<Icon name="ruler" />} title="Nenhuma avaliação encontrada" description={assessments.length === 0 ? 'Registre a primeira avaliação para começar o acompanhamento.' : 'Nenhuma avaliação para o aluno selecionado.'} action={<Link className="btn" to="/avaliacoes/nova">Nova avaliação</Link>} />
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Data</th><th>Aluno</th><th>Peso</th><th>IMC</th><th>% Gordura</th><th>Densidade corporal</th><th>RCQ</th><th></th></tr></thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td>{formatDate(a.date)}</td>
                  <td><Link to={`/alunos/${a.studentId}`}><b>{studentName(a)}</b></Link></td>
                  <td>{formatKg(a.weight)}</td>
                  <td>{a.bmi ? a.bmi.toFixed(1) : calcBmi(a.weight, a.height)?.toFixed(1) ?? '—'}</td>
                  <td>{formatPct(a.bodyFatPct)}</td>
                  <td>{formatDensity(a.bodyDensity)}</td>
                  <td>{formatRatio(a.waistHipRatio)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <Link className="btn secondary sm" to={`/avaliacoes/${a.id}/editar`}>Editar</Link>{' '}
                    <button type="button" className="btn danger-outline sm" onClick={() => setToDelete(a)}>Excluir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <ConfirmModal open={!!toDelete} title="Excluir avaliação?" message={`Excluir a avaliação de ${toDelete ? studentName(toDelete) : ''} do dia ${toDelete ? formatDate(toDelete.date) : ''}? Esta ação não pode ser desfeita.`} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} loading={deleting} />
    </div>
  )
}
