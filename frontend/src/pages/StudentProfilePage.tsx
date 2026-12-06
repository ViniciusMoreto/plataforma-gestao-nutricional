import { Icon } from '../components/Icons'
import { useEffect, useState } from 'react'
import { studentsApi, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../components/Toast'
import { formatDate } from '../lib/format'

export default function StudentProfilePage() {
  const [student, setStudent] = useState<Student | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    studentsApi.getMe()
      .then(setStudent)
      .catch((err: Error) => toast(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [toast])

  if (loading) return <Loading label="Carregando seu perfil…" />
  if (!student) return <div className="card"><EmptyState icon={<Icon name="user" />} title="Perfil não encontrado" description="Não conseguimos carregar o seu perfil." /></div>

  return (
    <div>
      <div className="page-head"><div><h1>Meu Perfil</h1><p>Seus dados cadastrais. Para corrigir algum dado, fale com seu nutricionista.</p></div></div>
      <div className="card">
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 18 }}>
          <span className="avatar lg" aria-hidden="true">{student.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')}</span>
          <div><h2 style={{ margin: 0 }}>{student.name}</h2><p className="sub" style={{ margin: 0 }}>{student.email}</p></div>
          <span className={`badge ${student.active ? 'green' : 'gray'}`} style={{ marginLeft: 'auto' }}>{student.active ? 'Ativo' : 'Inativo'}</span>
        </div>
        <div className="kv">
          <div className="item"><div className="k">E-mail</div><div className="v" style={{ fontSize: 14, wordBreak: 'break-all' }}>{student.email}</div></div>
          <div className="item"><div className="k">Telefone</div><div className="v">{student.phone ?? '—'}</div></div>
          <div className="item"><div className="k">Nascimento</div><div className="v">{formatDate(student.birthDate)}</div></div>
          <div className="item"><div className="k">Sexo</div><div className="v">{student.gender ?? '—'}</div></div>
          <div className="item"><div className="k">Objetivo</div><div className="v" style={{ fontSize: 15 }}>{student.goal ?? '—'}</div></div>
          <div className="item"><div className="k">Cliente desde</div><div className="v">{formatDate(student.createdAt)}</div></div>
        </div>
        {student.notes ? <><h3 style={{ marginTop: 18 }}>Observações do nutricionista</h3><p style={{ whiteSpace: 'pre-wrap' }}>{student.notes}</p></> : null}
      </div>
    </div>
  )
}
