import { Icon } from '../components/Icons'
import { useEffect, useState } from 'react'
import { filesApi, type FileItem } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../components/Toast'
import { formatDate, formatFileSize } from '../lib/format'

export default function StudentFiles() {
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    filesApi.list()
      .then(setFiles)
      .catch((err: Error) => toast(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [toast])

  const download = async (f: FileItem) => {
    setDownloadingId(f.id)
    try {
      const blob = await filesApi.download(f.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = f.fileName || f.title
      document.body.appendChild(a); a.click(); a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível baixar o arquivo.', 'error')
    } finally { setDownloadingId(null) }
  }

  if (loading) return <Loading label="Carregando seus documentos…" />

  return (
    <div>
      <div className="page-head"><div><h1>Meus Documentos</h1><p>{files.length} documento(s) disponível(is) para você.</p></div></div>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {files.length === 0 ? (
          <EmptyState icon={<Icon name="folder" />} title="Nenhum documento" description="Exames e documentos enviados pelo seu nutricionista aparecerão aqui." />
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Documento</th><th>Categoria</th><th>Tamanho</th><th>Enviado em</th><th></th></tr></thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id}>
                  <td><b>{f.title}</b><br /><span style={{ color: 'var(--muted)', fontSize: 13 }}>{f.description ?? f.fileName}</span></td>
                  <td>{f.category}</td><td>{formatFileSize(f.size)}</td><td>{formatDate(f.createdAt)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="btn sm" disabled={downloadingId === f.id} onClick={() => download(f)}>{downloadingId === f.id ? 'Baixando…' : 'Baixar'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </div>
  )
}
