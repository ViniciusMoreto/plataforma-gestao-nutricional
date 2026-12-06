import { Icon } from '../components/Icons'
import { useEffect, useMemo, useState } from 'react'
import { filesApi, type FileItem } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../components/Toast'
import { formatDate } from '../lib/format'

export default function StudentPhotos() {
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const { toast } = useToast()

  useEffect(() => {
    filesApi.list()
      .then(setFiles)
      .catch((err: Error) => toast(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [toast])

  const photos = useMemo(() => files.filter((f) => {
    const isImage = f.type === 'IMAGE' || /\.(jpe?g|png|webp|gif)$/i.test(f.fileName ?? '')
    if (!isImage) return false
    if (categoryFilter && f.category !== categoryFilter) return false
    return true
  }), [files, categoryFilter])

  const toggleSelect = (id: string) => setSelected((cur) => {
    if (cur.includes(id)) return cur.filter((x) => x !== id)
    if (cur.length >= 2) return [cur[1], id]
    return [...cur, id]
  })
  const selectedPhotos = selected.map((id) => photos.find((p) => p.id === id)).filter((p): p is FileItem => !!p)

  if (loading) return <Loading label="Carregando suas fotos…" />

  return (
    <div>
      <div className="page-head"><div><h1>Minhas Fotos</h1><p>Suas fotos de evolução. Selecione duas para comparar lado a lado.</p></div></div>
      <div className="toolbar">
        <select className="input" aria-label="Filtrar por categoria" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">Todas as categorias</option>
          {['Frente', 'Lado', 'Costas', 'Outro'].map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {selected.length > 0 ? <button type="button" className="btn secondary sm" onClick={() => setSelected([])}>Limpar seleção ({selected.length}/2)</button> : null}
      </div>

      {selectedPhotos.length === 2 ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2>Comparação lado a lado</h2>
          <div className="compare-photos">
            {selectedPhotos.map((p) => (
              <figure key={p.id}>
                <img src={filesApi.downloadUrl(p.id)} alt={p.title} />
                <figcaption>{p.title} • {formatDate(p.createdAt)}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      ) : null}

      {photos.length === 0 ? (
        <div className="card"><EmptyState icon={<Icon name="camera" />} title="Nenhuma foto ainda" description="Suas fotos de evolução aparecerão aqui quando forem enviadas pelo seu nutricionista." /></div>
      ) : (
        <div className="photo-grid">
          {photos.map((p) => (
            <button key={p.id} type="button" className={`photo-card${selected.includes(p.id) ? ' selected' : ''}`} onClick={() => toggleSelect(p.id)} aria-pressed={selected.includes(p.id)} style={{ padding: 0, textAlign: 'left', cursor: 'pointer' }}>
              <img src={filesApi.downloadUrl(p.id)} alt={p.title} loading="lazy" />
              <div className="meta"><b style={{ display: 'block' }}>{p.title}</b><span style={{ color: 'var(--muted)' }}>{p.category} • {formatDate(p.createdAt)}</span></div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
