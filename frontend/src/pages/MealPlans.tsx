import { Icon } from '../components/Icons'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { mealPlansApi, studentsApi, type MealPlan, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { ConfirmModal } from '../components/ConfirmModal'
import { useToast } from '../components/Toast'
import { formatDate } from '../lib/format'

const STATUS_LABEL: Record<string, string> = { ACTIVE: 'Ativo', DRAFT: 'Rascunho', ARCHIVED: 'Arquivado' }

export default function MealPlans() {
  const [plans, setPlans] = useState<MealPlan[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [studentFilter, setStudentFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [toDelete, setToDelete] = useState<MealPlan | null>(null)
  const [deleting, setDeleting] = useState(false)
  const { toast } = useToast()

  const load = async () => {
    setLoading(true)
    try {
      const [p, s] = await Promise.all([mealPlansApi.list(), studentsApi.list()])
      setPlans(p); setStudents(s)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível carregar os planos.', 'error')
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => plans.filter((p) => {
    if (studentFilter && p.studentId !== studentFilter) return false
    if (statusFilter && p.status !== statusFilter) return false
    return true
  }), [plans, studentFilter, statusFilter])

  const studentName = (p: MealPlan) => p.studentName ?? students.find((s) => s.id === p.studentId)?.name ?? 'Aluno'

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await mealPlansApi.remove(toDelete.id)
      toast('Plano alimentar excluído.', 'success')
      setToDelete(null)
      await load()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível excluir o plano.', 'error')
    } finally { setDeleting(false) }
  }

  if (loading) return <Loading label="Carregando planos alimentares…" />

  return (
    <div>
      <div className="page-head">
        <div><h1>Planos alimentares</h1><p>{plans.length} plano(s) criado(s).</p></div>
        <Link className="btn" to="/planos/novo">+ Novo plano</Link>
      </div>

      <div className="toolbar">
        <select className="input" aria-label="Filtrar por aluno" value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)}>
          <option value="">Todos os alunos</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="input" aria-label="Filtrar por status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Todos os status</option>
          <option value="ACTIVE">Ativo</option><option value="DRAFT">Rascunho</option><option value="ARCHIVED">Arquivado</option>
        </select>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <EmptyState icon={<Icon name="meal" />} title="Nenhum plano encontrado" description={plans.length === 0 ? 'Crie o primeiro plano alimentar para um aluno.' : 'Ajuste os filtros.'} action={<Link className="btn" to="/planos/novo">Novo plano</Link>} />
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Plano</th><th>Aluno</th><th>Refeições</th><th>Validade</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.title}</b></td>
                  <td><Link to={`/alunos/${p.studentId}`}>{studentName(p)}</Link></td>
                  <td>{p.meals.length}</td>
                  <td>{p.validUntil ? `até ${formatDate(p.validUntil)}` : '—'}</td>
                  <td><span className={`badge ${p.status === 'ACTIVE' ? 'green' : 'gray'}`}>{STATUS_LABEL[p.status] ?? p.status}</span></td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <Link className="btn secondary sm" to={`/planos/${p.id}/editar`}>Editar / Imprimir</Link>{' '}
                    <button type="button" className="btn danger-outline sm" onClick={() => setToDelete(p)}>Excluir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <ConfirmModal open={!!toDelete} title="Excluir plano alimentar?" message={`Excluir o plano “${toDelete?.title ?? ''}”? Esta ação não pode ser desfeita.`} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} loading={deleting} />
    </div>
  )
}
