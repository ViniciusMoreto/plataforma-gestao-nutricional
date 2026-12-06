import { Icon } from '../components/Icons'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { filesApi, studentsApi, ApiError, type FileItem, type Student } from '../lib/api'
import { Loading } from '../components/Loading'
import { EmptyState } from '../components/EmptyState'
import { ConfirmModal } from '../components/ConfirmModal'
import { useToast } from '../components/Toast'
import { formatDate, formatFileSize } from '../lib/format'

const CATEGORIES = ['Avaliação', 'Exame', 'Plano alimentar', 'Foto de evolução', 'Receita', 'Outro']
const PHOTO_CATEGORIES = ['Frente', 'Lado', 'Costas', 'Outro']

export default function Files() {
  const [files, setFiles] = useState<FileItem[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [studentFilter, setStudentFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [studentId, setStudentId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<'PDF' | 'IMAGE' | 'DOCUMENT'>('PDF')
  // Categoria da foto (só quando type=IMAGE) e categoria do documento
  // (só quando não é foto): antes, um único campo servia para os dois e
  // a categoria do documento era descartada — e uma foto recebia
  // categoriaFoto=OUTRA mesmo com "Frente" selecionado.
  const [photoCategory, setPhotoCategory] = useState(PHOTO_CATEGORIES[0])
  const [documentCategory, setDocumentCategory] = useState(CATEGORIES[0])
  const [file, setFile] = useState<File | null>(null)
  const [formError, setFormError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [toDelete, setToDelete] = useState<FileItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const { toast } = useToast()

  const load = async () => {
    setLoading(true)
    try {
      const [f, s] = await Promise.all([filesApi.list(), studentsApi.list()])
      setFiles(f); setStudents(s)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível carregar os arquivos.', 'error')
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => files.filter((f) => {
    if (studentFilter && f.studentId !== studentFilter) return false
    if (categoryFilter && f.category !== categoryFilter) return false
    return true
  }), [files, studentFilter, categoryFilter])

  const studentName = (f: FileItem) => f.studentName ?? students.find((s) => s.id === f.studentId)?.name ?? 'Aluno'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!studentId) { setFormError('Selecione o aluno.'); return }
    if (title.trim().length < 3) { setFormError('Informe um título para o arquivo.'); return }
    if (!file) { setFormError('Selecione um arquivo (PDF ou imagem).'); return }
    setUploading(true)
    try {
      // O mapeamento para o formato do backend (campo "arquivo", titulo,
      // tipo PLANO/DOCUMENTO/FOTO, categoriaFoto, categoriaDocumento)
      // vive em filesApi.upload.
      await filesApi.upload(studentId, {
        title: title.trim(), description: description.trim(), type,
        category: photoCategory, documentCategory, file,
      })
      toast('Arquivo enviado com sucesso.', 'success')
      setShowForm(false); setTitle(''); setDescription(''); setFile(null)
      await load()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Não foi possível enviar o arquivo.')
    } finally { setUploading(false) }
  }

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

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await filesApi.remove(toDelete.id)
      toast('Arquivo excluído.', 'success')
      setToDelete(null); await load()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível excluir o arquivo.', 'error')
    } finally { setDeleting(false) }
  }

  if (loading) return <Loading label="Carregando arquivos…" />

  return (
    <div>
      <div className="page-head">
        <div><h1>Arquivos</h1><p>{files.length} arquivo(s) enviado(s).</p></div>
        <button type="button" className="btn" onClick={() => { setShowForm(!showForm); setFormError('') }}>{showForm ? 'Fechar envio' : '+ Enviar arquivo'}</button>
      </div>

      {showForm ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2>Enviar arquivo</h2>
          <p className="sub">PDF ou imagem (ex.: exames, receitas, documentos).</p>
          {formError ? <div className="form-error" role="alert">{formError}</div> : null}
          <form onSubmit={submit} noValidate>
            <div className="form-grid">
              <div className="field"><label htmlFor="student">Aluno <span className="req">*</span></label>
                <select id="student" value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
                  <option value="">Selecionar aluno…</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="field"><label htmlFor="title">Título <span className="req">*</span></label><input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Exame de sangue — janeiro" required /></div>
              <div className="field"><label htmlFor="type">Tipo</label>
                <select id="type" value={type} onChange={(e) => setType(e.target.value as 'PDF' | 'IMAGE' | 'DOCUMENT')}>
                  <option value="PDF">PDF</option><option value="IMAGE">Imagem</option><option value="DOCUMENT">Documento</option>
                </select>
              </div>
              <div className="field"><label htmlFor="category">Categoria</label>
                {type === 'IMAGE' ? (
                  <select id="category" value={photoCategory} onChange={(e) => setPhotoCategory(e.target.value)}>
                    {PHOTO_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                ) : (
                  <select id="category" value={documentCategory} onChange={(e) => setDocumentCategory(e.target.value)}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                )}
              </div>
              <div className="field full"><label htmlFor="description">Descrição</label><textarea id="description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
              <div className="field full"><label htmlFor="file">Arquivo (PDF ou imagem) <span className="req">*</span></label><input id="file" type="file" accept=".pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />{file ? <span className="hint">{file.name} — {formatFileSize(file.size)}</span> : null}</div>
            </div>
            <div className="btn-row" style={{ marginTop: 16 }}>
              <button type="submit" className="btn" disabled={uploading}>{uploading ? 'Enviando…' : 'Enviar arquivo'}</button>
              <button type="button" className="btn secondary" onClick={() => setShowForm(false)}>Cancelar</button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="toolbar">
        <select className="input" aria-label="Filtrar por aluno" value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)}>
          <option value="">Todos os alunos</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="input" aria-label="Filtrar por categoria" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">Todas as categorias</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <EmptyState icon={<Icon name="folder" />} title="Nenhum arquivo encontrado" description={files.length === 0 ? 'Envie o primeiro arquivo para um aluno.' : 'Ajuste os filtros.'} />
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Título</th><th>Aluno</th><th>Categoria</th><th>Tipo</th><th>Tamanho</th><th>Enviado em</th><th></th></tr></thead>
            <tbody>
              {filtered.map((f) => (
                <tr key={f.id}>
                  <td><b>{f.title}</b><br /><span style={{ color: 'var(--muted)', fontSize: 13 }}>{f.description ?? f.fileName}</span></td>
                  <td>{studentName(f)}</td><td>{f.category}</td><td><span className="badge">{f.type}</span></td>
                  <td>{formatFileSize(f.size)}</td><td>{formatDate(f.createdAt)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button type="button" className="btn secondary sm" disabled={downloadingId === f.id} onClick={() => download(f)}>{downloadingId === f.id ? 'Baixando…' : 'Baixar'}</button>{' '}
                    <button type="button" className="btn danger-outline sm" onClick={() => setToDelete(f)}>Excluir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <ConfirmModal open={!!toDelete} title="Excluir arquivo?" message={`Excluir “${toDelete?.title ?? ''}”? O arquivo será removido permanentemente.`} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} loading={deleting} />
    </div>
  )
}
