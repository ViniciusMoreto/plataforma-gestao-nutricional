import { Icon } from '../components/Icons'
import { useEffect, useState } from 'react'
import { mealPlansApi, type MealPlan } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../components/Toast'
import { formatDate } from '../lib/format'

export default function StudentMealPlan() {
  const [plans, setPlans] = useState<MealPlan[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    mealPlansApi.list()
      .then(setPlans)
      .catch((err: Error) => toast(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [toast])

  if (loading) return <Loading label="Carregando seu plano alimentar…" />
  const active = plans.find((p) => p.status === 'ACTIVE') ?? plans[0]

  if (!active) {
    return (
      <div>
        <div className="page-head"><div><h1>Meu Plano</h1><p>Seu plano alimentar atual.</p></div></div>
        <div className="card"><EmptyState icon={<Icon name="meal" />} title="Nenhum plano alimentar" description="Seu nutricionista ainda não publicou um plano alimentar para você." /></div>
      </div>
    )
  }

  return (
    <div>
      <div className="print-only print-header">
        <h1>Plano alimentar — {active.title}</h1>
        <p>{active.validUntil ? `Válido até ${formatDate(active.validUntil)}` : ''}</p>
      </div>
      <div className="page-head no-print">
        <div><h1>{active.title}</h1><p>{active.validUntil ? `Válido até ${formatDate(active.validUntil)}` : 'Sem validade definida'} • {active.meals.length} refeições</p></div>
        <button type="button" className="btn secondary" onClick={() => window.print()}><Icon name="printer" size={16} /> Imprimir / Exportar PDF</button>
      </div>

      {plans.length > 1 ? (
        <p style={{ color: 'var(--muted)' }}>Você tem {plans.length} planos; este é o plano ativo mais recente.</p>
      ) : null}

      {active.meals.map((meal, i) => (
        <div key={meal.id ?? i} className="card" style={{ marginBottom: 14 }}>
          <h3>{meal.name} <span style={{ color: 'var(--muted)', fontWeight: 500, fontSize: 14 }}>• {meal.time}</span></h3>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Alimento</th><th style={{ textAlign: 'right' }}>Quantidade</th><th>Observações</th></tr></thead>
            <tbody>
              {meal.foods.map((f, j) => (
                <tr key={f.id ?? j}><td><b>{f.name}</b></td><td style={{ textAlign: 'right' }}>{f.quantity} {f.unit}</td><td>{f.notes ?? '—'}</td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
      ))}

      {active.guidelines ? <div className="card" style={{ marginBottom: 14 }}><h3>Orientações gerais</h3><p style={{ whiteSpace: 'pre-wrap' }}>{active.guidelines}</p></div> : null}
      {active.substitutions ? <div className="card"><h3>Substituições permitidas</h3><p style={{ whiteSpace: 'pre-wrap' }}>{active.substitutions}</p></div> : null}
    </div>
  )
}
