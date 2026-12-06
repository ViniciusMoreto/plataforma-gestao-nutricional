import { Icon } from '../components/Icons'
import { useEffect, useMemo, useState } from 'react'
import { filesApi, studentsApi, type FileItem, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../components/Toast'
import { formatDate } from '../lib/format'

const PHOTO_CATEGORIES = ['Frente', 'Lado', 'Costas', 'Outro']

export default function Photos() {
  const [files, setFiles] = useState<FileItem[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [studentFilter, setStudentFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const { toast } = useToast()

  useEffect(() => {
    Promise.all([filesApi.list(), studentsApi.list()])
      .then(([f, s]) => { setFiles(f); setStudents(s) })
      .catch((err: Error) => toast(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [toast])

  const photos = useMemo(() => files.filter((f) => {
    const isImage = f.type === 'IMAGE' || /\.(jpe?g|png|webp|gif)$/i.test(f.fileName ?? '')
    if (!isImage) return false
    if (studentFilter && f.studentId !== studentFilter) return false
    if (categoryFilter && f.category !== categoryFilter) return false
    return true
  }), [files, studentFilter, categoryFilter])

  const toggleSelect = (id: string) => {
    setSelected((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id)
      if (cur.length >= 2) return [cur[1], id]
      return [...cur, id]
    })
  }

  const selectedPhotos = selected.map((id) => photos.find((p) => p.id === id)).filter((p): p is FileItem => !!p)
  const studentName = (f: FileItem) => f.studentName ?? students.find((s) => s.id === f.studentId)?.name ?? 'Aluno'

  if (loading) return <Loading label="Carregando fotos…" />

  return (
    <div>
      <div className="page-head">
        <div><h1>Fotos de evolução</h1><p>Selecione duas fotos para compará-las lado a lado.</p></div>
      </div>

      <div className="toolbar">
        <select className="input" aria-label="Filtrar por aluno" value={studentFilter} onChange={(e) => { setStudentFilter(e.target.value); setSelected([]) }}>
          <option value="">Todos os alunos</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="input" aria-label="Filtrar por categoria" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">Todas as categorias</option>
          {PHOTO_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {selected.length > 0 ? <button type="button" className="btn secondary sm" onClick={() => setSelected([])}>Limpar seleção ({selected.length}/2)</button> : null}
      </div>

      {selectedPhotos.length === 2 ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2>Comparação lado a lado</h2>
          <p className="sub">Clique em uma foto abaixo para trocar a seleção.</p>
          <div className="compare-photos">
            {selectedPhotos.map((p) => (
              <figure key={p.id}>
                <img src={filesApi.downloadUrl(p.id)} alt={`${p.title} — ${studentName(p)}`} />
                <figcaption>{p.title} • {studentName(p)} • {formatDate(p.createdAt)}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      ) : null}

      {photos.length === 0 ? (
        <div className="card"><EmptyState icon={<Icon name="camera" />} title="Nenhuma foto encontrada" description="Envie fotos de evolução na página de Arquivos, com o tipo Imagem." /></div>
      ) : (
        <div className="photo-grid">
          {photos.map((p) => (
            <button key={p.id} type="button" className={`photo-card${selected.includes(p.id) ? ' selected' : ''}`} onClick={() => toggleSelect(p.id)} aria-pressed={selected.includes(p.id)} style={{ padding: 0, textAlign: 'left', cursor: 'pointer' }}>
              <img src={filesApi.downloadUrl(p.id)} alt={`${p.title} — ${studentName(p)}`} loading="lazy" />
              <div className="meta">
                <b style={{ display: 'block' }}>{p.title}</b>
                <span style={{ color: 'var(--muted)' }}>{studentName(p)} • {p.category} • {formatDate(p.createdAt)}</span>
                {selected.includes(p.id) ? <span className="badge green" style={{ marginTop: 6 }}>Selecionada para comparar</span> : null}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
