import { Icon } from '../components/Icons'
import { useEffect, useState } from 'react'
import { assessmentsApi, type Assessment } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../components/Toast'
import { bmiCategory, calcBmi, formatCm, formatDate, formatDensity, formatKg, formatNumber, formatPct, formatRatio } from '../lib/format'

const CIRC_DETAIL: { label: string; get: (a: Assessment) => number | null | undefined }[] = [
  { label: 'Pescoço', get: (a) => a.circumferences?.neck },
  { label: 'Ombros', get: (a) => a.circumferences?.shoulder },
  { label: 'Tórax', get: (a) => a.circumferences?.chest },
  { label: 'Cintura', get: (a) => a.circumferences?.waist },
  { label: 'Abdômen', get: (a) => a.circumferences?.abdomen },
  { label: 'Quadril', get: (a) => a.circumferences?.hip },
  { label: 'Braço relaxado direito', get: (a) => a.circumferences?.rightArmRelaxed },
  { label: 'Braço relaxado esquerdo', get: (a) => a.circumferences?.leftArmRelaxed },
  { label: 'Braço contraído direito', get: (a) => a.circumferences?.rightArmFlexed },
  { label: 'Braço contraído esquerdo', get: (a) => a.circumferences?.leftArmFlexed },
  { label: 'Antebraço direito', get: (a) => a.circumferences?.rightForearm },
  { label: 'Antebraço esquerdo', get: (a) => a.circumferences?.leftForearm },
  { label: 'Punho direito', get: (a) => a.circumferences?.rightWrist },
  { label: 'Punho esquerdo', get: (a) => a.circumferences?.leftWrist },
  { label: 'Coxa direita', get: (a) => a.circumferences?.rightThigh },
  { label: 'Coxa esquerda', get: (a) => a.circumferences?.leftThigh },
  { label: 'Coxa proximal direita', get: (a) => a.circumferences?.rightThighProximal },
  { label: 'Coxa proximal esquerda', get: (a) => a.circumferences?.leftThighProximal },
  { label: 'Panturrilha direita', get: (a) => a.circumferences?.rightCalf },
  { label: 'Panturrilha esquerda', get: (a) => a.circumferences?.leftCalf },
]
const SKIN_DETAIL: { label: string; get: (a: Assessment) => number | null | undefined }[] = [
  { label: 'Tricipital', get: (a) => a.skinfolds?.triceps },
  { label: 'Bicipital', get: (a) => a.skinfolds?.biceps },
  { label: 'Subescapular', get: (a) => a.skinfolds?.subscapular },
  { label: 'Suprailíaca', get: (a) => a.skinfolds?.suprailiac },
  { label: 'Abdominal', get: (a) => a.skinfolds?.abdominal },
  { label: 'Coxa', get: (a) => a.skinfolds?.thigh },
  { label: 'Peitoral', get: (a) => a.skinfolds?.chest },
  { label: 'Axilar média', get: (a) => a.skinfolds?.axilarMedia },
]

function OrigemBadge({ fonte }: { fonte?: 'automático' | 'manual' | null }) {
  if (!fonte) return null
  return (
    <span className={`badge ${fonte === 'automático' ? 'green' : 'amber'}`} style={{ marginLeft: 6, fontSize: 11, verticalAlign: 'middle' }}>
      {fonte}
    </span>
  )
}

export default function StudentAssessments() {
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    assessmentsApi.list()
      .then((a) => setAssessments([...a].sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime())))
      .catch((err: Error) => toast(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [toast])

  if (loading) return <Loading label="Carregando suas avaliações…" />

  return (
    <div>
      <div className="page-head">
        <div><h1>Minhas Avaliações</h1><p>{assessments.length} avaliação(ões) registrada(s).</p></div>
        <button type="button" className="btn secondary no-print" onClick={() => window.print()}><Icon name="printer" size={16} /> Imprimir / Exportar PDF</button>
      </div>
      {assessments.length === 0 ? (
        <div className="card"><EmptyState icon={<Icon name="ruler" />} title="Nenhuma avaliação ainda" description="Sua primeira avaliação aparecerá aqui assim que for registrada pelo seu nutricionista." /></div>
      ) : (
        assessments.map((a) => {
          const bmi = a.bmi ?? calcBmi(a.weight, a.height)
          return (
            <div key={a.id} className="card" style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0 }}>Avaliação de {formatDate(a.date)}</h3>
                <span className="badge green">{bmi ? `${bmi.toFixed(1)} — ${bmiCategory(bmi)}` : '—'}</span>
              </div>
              <div className="kv" style={{ marginTop: 14 }}>
                <div className="item"><div className="k">Peso</div><div className="v">{formatKg(a.weight)}</div></div>
                <div className="item"><div className="k">Altura</div><div className="v">{a.height ? `${a.height} cm` : '—'}</div></div>
                <div className="item"><div className="k">% Gordura</div><div className="v">{formatPct(a.bodyFatPct)}<OrigemBadge fonte={a.fontesCalculo?.percentualGordura} /></div>{a.gorduraFonte === 'jackson-pollock' ? <div style={{ fontSize: 12, color: 'var(--muted)' }}>Estimativa Jackson &amp; Pollock + Siri</div> : a.gorduraFonte === 'bioimpedancia' ? <div style={{ fontSize: 12, color: 'var(--muted)' }}>Bioimpedância (manual)</div> : null}</div>
                <div className="item"><div className="k">Densidade corporal</div><div className="v">{formatDensity(a.bodyDensity)}<OrigemBadge fonte={a.fontesCalculo?.densidadeCorporal} /></div></div>
                <div className="item"><div className="k">Massa de gordura</div><div className="v">{formatKg(a.fatMassKg)}<OrigemBadge fonte={a.fontesCalculo?.massaGordaKg} /></div></div>
                <div className="item"><div className="k">Cintura</div><div className="v">{formatCm(a.circumferences?.waist)}</div></div>
                <div className="item"><div className="k">Quadril</div><div className="v">{formatCm(a.circumferences?.hip)}</div></div>
                <div className="item"><div className="k">RCQ</div><div className="v">{formatRatio(a.waistHipRatio)}<OrigemBadge fonte={a.fontesCalculo?.rcq} /></div></div>
                <div className="item"><div className="k">% Massa magra</div><div className="v">{formatPct(a.leanMassPct)}<OrigemBadge fonte={a.fontesCalculo?.percentualMassaMagra} /></div></div>
                <div className="item"><div className="k">Soma das dobras</div><div className="v">{a.skinfoldSum != null ? `${formatNumber(a.skinfoldSum, 2)} mm` : '—'}<OrigemBadge fonte={a.fontesCalculo?.somaDobras} /></div></div>
                <div className="item"><div className="k">Média dos CMB</div><div className="v">{formatCm(a.cmbAvg)}<OrigemBadge fonte={a.fontesCalculo?.mediaCmb} /></div></div>
                <div className="item"><div className="k">Média dos AMB</div><div className="v">{a.ambAvg != null ? `${formatNumber(a.ambAvg, 2)} cm²` : '—'}<OrigemBadge fonte={a.fontesCalculo?.mediaAmb} /></div></div>
                <div className="item"><div className="k">Média dos AGB</div><div className="v">{a.agbAvg != null ? `${formatNumber(a.agbAvg, 2)} cm²` : '—'}<OrigemBadge fonte={a.fontesCalculo?.mediaAgb} /></div></div>
              </div>
              <details className="section" style={{ marginTop: 14 }}>
                <summary>Medidas completas da avaliação</summary>
                <h3>Circunferências (cm) — 20 medidas</h3>
                <div className="kv">
                  {CIRC_DETAIL.map((f) => (
                    <div className="item" key={f.label}><div className="k">{f.label}</div><div className="v">{formatCm(f.get(a))}</div></div>
                  ))}
                </div>
                <h3 style={{ marginTop: 16 }}>Dobras cutâneas (mm)</h3>
                <div className="kv">
                  {SKIN_DETAIL.map((f) => (
                    <div className="item" key={f.label}><div className="k">{f.label}</div><div className="v">{f.get(a) != null ? `${formatNumber(f.get(a), 2)} mm` : '—'}</div></div>
                  ))}
                </div>
                <h3 style={{ marginTop: 16 }}>Composição corporal</h3>
                <p className="sub">Valores calculados automaticamente a partir das medidas — o selo indica a origem de cada valor.</p>
                <div className="kv">
                  <div className="item"><div className="k">CMB direito</div><div className="v">{formatCm(a.cmbRight)}<OrigemBadge fonte={a.fontesCalculo?.cmbDireito} /></div></div>
                  <div className="item"><div className="k">CMB esquerdo</div><div className="v">{formatCm(a.cmbLeft)}<OrigemBadge fonte={a.fontesCalculo?.cmbEsquerdo} /></div></div>
                  <div className="item"><div className="k">Média dos CMB</div><div className="v">{formatCm(a.cmbAvg)}<OrigemBadge fonte={a.fontesCalculo?.mediaCmb} /></div></div>
                  <div className="item"><div className="k">AMB direito</div><div className="v">{a.ambRight != null ? `${formatNumber(a.ambRight, 2)} cm²` : '—'}<OrigemBadge fonte={a.fontesCalculo?.ambDireito} /></div></div>
                  <div className="item"><div className="k">AMB esquerdo</div><div className="v">{a.ambLeft != null ? `${formatNumber(a.ambLeft, 2)} cm²` : '—'}<OrigemBadge fonte={a.fontesCalculo?.ambEsquerdo} /></div></div>
                  <div className="item"><div className="k">Média dos AMB</div><div className="v">{a.ambAvg != null ? `${formatNumber(a.ambAvg, 2)} cm²` : '—'}<OrigemBadge fonte={a.fontesCalculo?.mediaAmb} /></div></div>
                  <div className="item"><div className="k">AGB direito</div><div className="v">{a.agbRight != null ? `${formatNumber(a.agbRight, 2)} cm²` : '—'}<OrigemBadge fonte={a.fontesCalculo?.agbDireito} /></div></div>
                  <div className="item"><div className="k">AGB esquerdo</div><div className="v">{a.agbLeft != null ? `${formatNumber(a.agbLeft, 2)} cm²` : '—'}<OrigemBadge fonte={a.fontesCalculo?.agbEsquerdo} /></div></div>
                  <div className="item"><div className="k">Média dos AGB</div><div className="v">{a.agbAvg != null ? `${formatNumber(a.agbAvg, 2)} cm²` : '—'}<OrigemBadge fonte={a.fontesCalculo?.mediaAgb} /></div></div>
                  <div className="item"><div className="k">Massa magra</div><div className="v">{formatKg(a.leanMassKg)}<OrigemBadge fonte={a.fontesCalculo?.massaMagraKg} /></div></div>
                  <div className="item"><div className="k">Densidade corporal</div><div className="v">{formatDensity(a.bodyDensity)}<OrigemBadge fonte={a.fontesCalculo?.densidadeCorporal} /></div>{a.densidadeFonte === 'jackson-pollock' ? <div style={{ fontSize: 12, color: 'var(--muted)' }}>Jackson &amp; Pollock</div> : a.densidadeFonte === 'siri-inversa' ? <div style={{ fontSize: 12, color: 'var(--muted)' }}>Siri inversa (% de gordura)</div> : null}</div>
                  <div className="item"><div className="k">TMB</div><div className="v">{a.basalMetabolicRate != null ? `${formatNumber(a.basalMetabolicRate, 0)} kcal` : '—'}<OrigemBadge fonte={a.fontesCalculo?.tmbKcal} /></div></div>
                </div>
              </details>
              {a.notes ? <p style={{ whiteSpace: 'pre-wrap', marginTop: 14, color: 'var(--muted)' }}>{a.notes}</p> : null}
            </div>
          )
        })
      )}
    </div>
  )
}
