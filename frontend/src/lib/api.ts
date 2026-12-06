// NutriGestão — cliente HTTP tipado para a API (base /api)
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:4000'
const API_BASE = `${API_URL.replace(/\/$/, '')}/api`

export const TOKEN_KEY = 'nutrigestao_token'
export const USER_KEY = 'nutrigestao_user'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  if (!res.ok) {
    const record =
      data && typeof data === 'object' ? (data as Record<string, unknown>) : null
    // O backend responde erros como { erro: "...", detalhes?: [{ campo, mensagem }] }.
    // Quando há detalhes de validação (zod), exibe a primeira mensagem de detalhe.
    const detalhes = record?.detalhes
    let msg: string | null = null
    if (Array.isArray(detalhes) && detalhes.length > 0) {
      const first = detalhes[0] as Record<string, unknown> | undefined
      if (first && typeof first.mensagem === 'string') msg = first.mensagem
    }
    if (!msg) {
      const raw =
        record?.erro ?? record?.message ?? record?.error
      if (typeof raw === 'string' && raw) msg = raw
    }
    throw new ApiError(res.status, msg || `Erro ${res.status}: ${res.statusText}`)
  }
  return data as T
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  return handleResponse<T>(res)
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),

  /** Upload multipart (arquivos). Não define Content-Type: o browser define o boundary. */
  async upload<T>(path: string, form: FormData): Promise<T> {
    const token = getToken()
    const headers: Record<string, string> = {}
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body: form })
    return handleResponse<T>(res)
  },

  /** Download de arquivo (retorna Blob). */
  async download(path: string): Promise<Blob> {
    const token = getToken()
    const headers: Record<string, string> = {}
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await fetch(`${API_BASE}${path}`, { headers })
    if (!res.ok) throw new ApiError(res.status, `Falha ao baixar o arquivo (${res.status})`)
    return res.blob()
  },

  downloadUrl(path: string): string {
    // <img src> e links diretos não enviam Authorization: o backend aceita
    // o JWT por query (?token=...) só no download (ver files.ts).
    const token = getToken()
    const url = `${API_BASE}${path}`
    return token ? `${url}?token=${encodeURIComponent(token)}` : url
  },
}

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------
export type Role = 'NUTRITIONIST' | 'STUDENT'

export interface User {
  id: string
  name: string
  email: string
  role: Role
}

export interface AuthResponse {
  token: string
  user: User
}

// ---------------------------------------------------------------------------
// Formato bruto da API de autenticação (backend, em português) e mapeamento
// para os tipos do frontend (em inglês). O backend devolve:
//   login/login-aluno -> { token, usuario: { id, nome, email, papel } }
//   setup            -> { nutricionista: { id, nome, email, crn } } (sem token)
//   forgot/reset/change-password -> { mensagem: "..." }
// ---------------------------------------------------------------------------
export interface BackendUsuario {
  id: string
  nome: string
  email: string
  papel: 'NUTRICIONISTA' | 'ALUNO'
}

export interface BackendAuthResponse {
  token: string
  usuario: BackendUsuario
}

export interface SetupResponse {
  nutricionista: { id: string; nome: string; email: string; crn?: string | null }
}

interface BackendMessageResponse {
  mensagem?: string
  message?: string
}

function mapAuthResponse(raw: BackendAuthResponse): AuthResponse {
  return {
    token: raw.token,
    user: {
      id: raw.usuario.id,
      name: raw.usuario.nome,
      email: raw.usuario.email,
      role: raw.usuario.papel === 'NUTRICIONISTA' ? 'NUTRITIONIST' : 'STUDENT',
    },
  }
}

function mapMessageResponse(raw: BackendMessageResponse): { message: string } {
  return { message: raw.mensagem ?? raw.message ?? '' }
}

export interface Student {
  id: string
  name: string
  email: string
  phone?: string
  birthDate?: string
  gender?: string
  active: boolean
  goal?: string
  notes?: string
  createdAt: string
  updatedAt?: string
  lastAssessmentAt?: string | null
  assessmentsCount?: number
}

export interface StudentInput {
  name: string
  email: string
  password?: string
  phone?: string
  birthDate?: string
  gender?: string
  goal?: string
  notes?: string
  active?: boolean
}

// ---------------------------------------------------------------------------
// Formato bruto da API de alunos (backend, em português) e mapeamento.
// Backend (createStudentSchema): { nomeCompleto, email, telefone,
// dataNascimento, sexo: MASCULINO|FEMININO|OUTRO, alturaCm?, observacoes,
// objetivo?, fotoUrl?, status: ATIVO|INATIVO, senha? }.
// ---------------------------------------------------------------------------
export interface BackendStudent {
  id: string
  nomeCompleto: string
  email: string
  telefone?: string | null
  dataNascimento: string
  sexo: 'MASCULINO' | 'FEMININO' | 'OUTRO'
  alturaCm?: number | null
  observacoes?: string | null
  objetivo?: string | null
  fotoUrl?: string | null
  status: 'ATIVO' | 'INATIVO'
  createdAt: string
  updatedAt?: string
  senhaTemporaria?: string
}

const SEXO_DISPLAY: Record<string, string> = {
  MASCULINO: 'Masculino',
  FEMININO: 'Feminino',
  OUTRO: 'Outro',
}

/** "Masculino"/"MASCULINO"/"M" -> "MASCULINO" (aceita os dois formatos). */
export function sexoParaEnum(sexo?: string | null): 'MASCULINO' | 'FEMININO' | 'OUTRO' | undefined {
  if (!sexo) return undefined
  const s = sexo.trim().toUpperCase()
  if (s === 'MASCULINO' || s === 'M' || s === 'HOMEM' || s === 'MALE') return 'MASCULINO'
  if (s === 'FEMININO' || s === 'F' || s === 'MULHER' || s === 'FEMALE') return 'FEMININO'
  if (s === 'OUTRO' || s === 'OTHER') return 'OUTRO'
  return undefined
}

function sexoParaDisplay(sexo?: string | null): string | undefined {
  if (!sexo) return undefined
  return SEXO_DISPLAY[sexo.trim().toUpperCase()] ?? sexo
}

type RawStudent = Partial<BackendStudent> &
  Partial<Student> & { name?: string; birthDate?: string; gender?: string; active?: boolean; notes?: string; phone?: string; objetivo?: string | null }

function mapStudent(raw: RawStudent): Student {
  const dataNasc = raw.dataNascimento ?? raw.birthDate
  return {
    id: raw.id as string,
    name: raw.nomeCompleto ?? raw.name ?? '',
    email: raw.email ?? '',
    phone: raw.telefone ?? raw.phone ?? undefined,
    birthDate: dataNasc ? String(dataNasc).slice(0, 10) : undefined,
    gender: sexoParaDisplay(raw.sexo ?? raw.gender),
    active: raw.status !== undefined ? raw.status === 'ATIVO' : (raw.active ?? true),
    goal: raw.objetivo ?? raw.goal ?? undefined,
    notes: raw.observacoes ?? raw.notes ?? undefined,
    createdAt: raw.createdAt ?? '',
    updatedAt: raw.updatedAt,
    lastAssessmentAt: raw.lastAssessmentAt ?? null,
    assessmentsCount: raw.assessmentsCount,
  }
}

/**
 * EN (formulário) -> PT (backend). `goal` -> `objetivo` (opcional).
 * Na atualização, campos anuláveis esvaziados (telefone, observações,
 * objetivo) são enviados como null para realmente limpar o valor — o
 * schema de update aceita null; no create, vazio é omitido (o schema de
 * create não aceita null nesses campos).
 */
function mapStudentInput(body: StudentInput | Partial<StudentInput>, forUpdate = false): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const opt = (v: string | undefined): string | null | undefined =>
    v === undefined ? undefined : v.trim() || (forUpdate ? null : undefined)
  if (body.name !== undefined) out.nomeCompleto = body.name.trim()
  if (body.email !== undefined) out.email = body.email.trim()
  if (body.phone !== undefined) out.telefone = opt(body.phone)
  if (body.birthDate !== undefined) out.dataNascimento = body.birthDate || undefined
  const sexo = sexoParaEnum(body.gender)
  if (sexo !== undefined) out.sexo = sexo
  if (body.notes !== undefined) out.observacoes = opt(body.notes)
  if (body.goal !== undefined) out.objetivo = opt(body.goal)
  if (body.active !== undefined) out.status = body.active ? 'ATIVO' : 'INATIVO'
  if (body.password !== undefined && body.password) out.senha = body.password
  return out
}

export interface Circumferences {
  neck?: number | null
  shoulder?: number | null
  chest?: number | null
  waist?: number | null
  abdomen?: number | null
  hip?: number | null
  rightArmRelaxed?: number | null
  leftArmRelaxed?: number | null
  rightArmFlexed?: number | null
  leftArmFlexed?: number | null
  rightForearm?: number | null
  leftForearm?: number | null
  rightWrist?: number | null
  leftWrist?: number | null
  rightThigh?: number | null
  leftThigh?: number | null
  rightThighProximal?: number | null
  leftThighProximal?: number | null
  rightCalf?: number | null
  leftCalf?: number | null
}

export interface Skinfolds {
  triceps?: number | null
  biceps?: number | null
  subscapular?: number | null
  suprailiac?: number | null
  abdominal?: number | null
  thigh?: number | null
  chest?: number | null
  axilarMedia?: number | null
}

export interface Assessment {
  id: string
  studentId: string
  studentName?: string
  date: string
  weight?: number | null
  height?: number | null
  bmi?: number | null
  bmiClassification?: string | null
  age?: number | null
  bodyFatPct?: number | null
  fatMassKg?: number | null
  leanMassKg?: number | null
  basalMetabolicRate?: number | null
  /** Densidade corporal (g/cm³), calculada automaticamente. */
  bodyDensity?: number | null
  densidadeCorporal?: number | null
  /** De onde veio a densidade: Jackson & Pollock ou Siri inversa. */
  densidadeFonte?: 'jackson-pollock' | 'siri-inversa' | null
  leanMassPct?: number | null
  waistHipRatio?: number | null
  skinfoldSum?: number | null
  cmbRight?: number | null
  cmbLeft?: number | null
  cmbAvg?: number | null
  ambRight?: number | null
  ambLeft?: number | null
  ambAvg?: number | null
  agbRight?: number | null
  agbLeft?: number | null
  agbAvg?: number | null
  /** Origem do % de gordura: estimativa por dobras ou bioimpedância manual. */
  gorduraFonte?: 'bioimpedancia' | 'jackson-pollock' | null
  /** Origem de cada indicador da composição: "automático" (calculado) ou "manual" (valor legado). */
  fontesCalculo?: Record<string, 'automático' | 'manual' | null>
  circumferences?: Circumferences
  skinfolds?: Skinfolds
  notes?: string
  createdAt: string
  updatedAt?: string
}

export type AssessmentInput = Omit<Assessment, 'id' | 'createdAt' | 'updatedAt' | 'studentName'>

// ---------------------------------------------------------------------------
// Avaliações: o backend aceita o formato aninhado em inglês, mas o formato
// canônico é o plano em português — enviamos em português. Campos calculados
// (IMC, % gordura por dobras, densidade, CMB/AMB/AGB, TMB) NÃO são enviados:
// o servidor os recalcula; só o % de gordura manual (bioimpedância) vai,
// como percentualGordura (tem prioridade sobre a estimativa por dobras).
// A resposta do backend (serializeAssessment) já vem nos campos em inglês
// do frontend, então a leitura é direta (pass-through).
// ---------------------------------------------------------------------------
const CIRC_PT: [keyof Circumferences, string][] = [
  ['neck', 'pescoco'], ['shoulder', 'ombros'], ['chest', 'torax'], ['waist', 'cintura'],
  ['abdomen', 'abdomen'], ['hip', 'quadril'],
  ['rightArmRelaxed', 'bracoRelaxadoDireito'], ['leftArmRelaxed', 'bracoRelaxadoEsquerdo'],
  ['rightArmFlexed', 'bracoContraidoDireito'], ['leftArmFlexed', 'bracoContraidoEsquerdo'],
  ['rightForearm', 'antebracoDireito'], ['leftForearm', 'antebracoEsquerdo'],
  ['rightWrist', 'punhoDireito'], ['leftWrist', 'punhoEsquerdo'],
  ['rightThigh', 'coxaDireita'], ['leftThigh', 'coxaEsquerda'],
  ['rightThighProximal', 'coxaProximalDireita'], ['leftThighProximal', 'coxaProximalEsquerda'],
  ['rightCalf', 'panturrilhaDireita'], ['leftCalf', 'panturrilhaEsquerda'],
]
const SKIN_PT: [keyof Skinfolds, string][] = [
  ['triceps', 'tricipital'], ['biceps', 'bicipital'], ['subscapular', 'subescapular'],
  ['suprailiac', 'suprailica'], ['abdominal', 'abdominal'], ['thigh', 'coxa'],
  ['chest', 'peitoral'], ['axilarMedia', 'axilarMedia'],
]

function mapAssessmentInput(body: AssessmentInput | Partial<AssessmentInput>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (body.studentId !== undefined) out.studentId = body.studentId
  if (body.date !== undefined) out.data = body.date
  if (body.weight !== undefined) out.pesoKg = body.weight
  if (body.height !== undefined) out.alturaCm = body.height
  if (body.bodyFatPct !== undefined) out.percentualGordura = body.bodyFatPct
  if (body.notes !== undefined) out.observacoes = body.notes
  if (body.circumferences) {
    for (const [en, pt] of CIRC_PT) {
      const v = body.circumferences[en]
      if (v !== undefined) out[pt] = v
    }
  }
  if (body.skinfolds) {
    for (const [en, pt] of SKIN_PT) {
      const v = body.skinfolds[en]
      if (v !== undefined) out[pt] = v
    }
  }
  return out
}

export interface CompareDifference {
  indicador: string
  rotulo: string
  unidade?: string
  de: number | null
  para: number | null
  absoluta: number | null
  percentual: number | null
}

export interface CompareResult {
  studentId: string
  first: Assessment
  second: Assessment
  a?: Assessment
  b?: Assessment
  diferencas?: CompareDifference[]
  diff: {
    weight?: number | null
    bmi?: number | null
    bodyFatPct?: number | null
    bodyDensity?: number | null
    fatMassKg?: number | null
    waist?: number | null
  }
}

export interface MealFood {
  id?: string
  name: string
  quantity: number
  unit: string
  notes?: string
}

export interface Meal {
  id?: string
  name: string
  time: string
  foods: MealFood[]
}

export interface MealPlan {
  id: string
  studentId: string
  studentName?: string
  title: string
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'
  validFrom?: string | null
  validUntil?: string | null
  meals: Meal[]
  guidelines?: string
  /** Recomendações do backend (recomendacoes): lidas e preservadas na edição. */
  recommendations?: string
  substitutions?: string
  /** Observações do backend (observacoes): lidas e preservadas na edição. */
  notes?: string
  createdAt: string
  updatedAt?: string
}

export type MealPlanInput = Omit<MealPlan, 'id' | 'createdAt' | 'updatedAt' | 'studentName'>

// ---------------------------------------------------------------------------
// Planos alimentares (backend, em português):
//   create: { studentId, titulo, dataInicio?, dataValidade?,
//             status: ATIVO|RASCUNHO|ARQUIVADO, orientacoesGerais?,
//             recomendacoes?, substituicoes?, observacoes?,
//             refeicoes: [{ nome, horario, ordem?,
//             alimentos: [{ nome, quantidade, unidade, observacoes? }] }] }
//   resposta: objeto Prisma cru (titulo, dataInicio, dataValidade,
//             orientacoesGerais, recomendacoes, substituicoes, observacoes,
//             meals: [{ nome, horario, foods: [...] }]).
//   DRAFT <-> RASCUNHO e validFrom <-> dataInicio são mapeados nos dois
//   sentidos; na atualização, datas esvaziadas vão como null (o schema de
//   update aceita null; no create, vazio é omitido).
// ---------------------------------------------------------------------------
type RawMealPlan = {
  id: string
  studentId: string
  titulo?: string
  title?: string
  dataInicio?: string | null
  dataValidade?: string | null
  status: 'ATIVO' | 'RASCUNHO' | 'ARQUIVADO' | 'ACTIVE' | 'ARCHIVED' | 'DRAFT'
  orientacoesGerais?: string | null
  guidelines?: string
  recomendacoes?: string | null
  recommendations?: string
  substituicoes?: string | null
  substitutions?: string
  observacoes?: string | null
  notes?: string
  meals?: {
    id?: string
    nome?: string
    name?: string
    horario?: string
    time?: string
    foods?: { id?: string; nome?: string; name?: string; quantidade?: number; quantity?: number; unidade?: string; unit?: string; observacoes?: string | null; notes?: string }[]
  }[]
  createdAt: string
  updatedAt?: string
}

function mapMealPlan(raw: RawMealPlan): MealPlan {
  return {
    id: raw.id,
    studentId: raw.studentId,
    title: raw.titulo ?? raw.title ?? '',
    status:
      raw.status === 'ATIVO' || raw.status === 'ACTIVE'
        ? 'ACTIVE'
        : raw.status === 'RASCUNHO' || raw.status === 'DRAFT'
          ? 'DRAFT'
          : 'ARCHIVED',
    validFrom: raw.dataInicio ? String(raw.dataInicio).slice(0, 10) : null,
    validUntil: raw.dataValidade ? String(raw.dataValidade).slice(0, 10) : null,
    meals: (raw.meals ?? []).map((m) => ({
      id: m.id,
      name: m.nome ?? m.name ?? '',
      time: m.horario ?? m.time ?? '',
      foods: (m.foods ?? []).map((f) => ({
        id: f.id,
        name: f.nome ?? f.name ?? '',
        quantity: f.quantidade ?? f.quantity ?? 0,
        unit: f.unidade ?? f.unit ?? '',
        notes: f.observacoes ?? f.notes ?? undefined,
      })),
    })),
    guidelines: raw.orientacoesGerais ?? raw.guidelines ?? undefined,
    recommendations: raw.recomendacoes ?? raw.recommendations ?? undefined,
    substitutions: raw.substituicoes ?? raw.substitutions ?? undefined,
    notes: raw.observacoes ?? raw.notes ?? undefined,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  }
}

function mapMealPlanInput(body: MealPlanInput | Partial<MealPlanInput>, forUpdate = false): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const opt = (v: string | undefined): string | null | undefined =>
    v === undefined ? undefined : v.trim() || (forUpdate ? null : undefined)
  const dateOrNull = (v: string | null | undefined): string | null | undefined =>
    v === undefined ? undefined : v || (forUpdate ? null : undefined)
  if (body.studentId !== undefined) out.studentId = body.studentId
  if (body.title !== undefined) out.titulo = body.title.trim()
  if (body.status !== undefined) {
    out.status = body.status === 'ACTIVE' ? 'ATIVO' : body.status === 'DRAFT' ? 'RASCUNHO' : 'ARQUIVADO'
  }
  if (body.validFrom !== undefined) out.dataInicio = dateOrNull(body.validFrom)
  if (body.validUntil !== undefined) out.dataValidade = dateOrNull(body.validUntil)
  if (body.guidelines !== undefined) out.orientacoesGerais = opt(body.guidelines)
  if (body.recommendations !== undefined) out.recomendacoes = opt(body.recommendations)
  if (body.substitutions !== undefined) out.substituicoes = opt(body.substitutions)
  if (body.notes !== undefined) out.observacoes = opt(body.notes)
  if (body.meals !== undefined) {
    out.refeicoes = body.meals.map((m, i) => ({
      nome: m.name.trim(),
      horario: m.time,
      ordem: i,
      alimentos: m.foods.map((f, j) => ({
        nome: f.name.trim(),
        quantidade: Number(f.quantity),
        unidade: f.unit,
        observacoes: f.notes?.trim() || undefined,
        ordem: j,
      })),
    }))
  }
  return out
}

export interface FileItem {
  id: string
  studentId: string
  studentName?: string
  title: string
  description?: string
  /** Tipo do backend: PLANO | DOCUMENTO | FOTO (exibido assim no badge). */
  type: string
  /**
   * Categoria exibida: categoria da foto (Frente/Lado/Costas/Outro) para
   * FOTO, ou a categoria do documento (Avaliação/Exame/...) para documentos.
   */
  category: string
  /** Categoria do documento (categoriaDocumento), só para não-fotos. */
  documentCategory?: string
  /** Plano alimentar ao qual o arquivo está anexado (anexo de plano). */
  mealPlanId?: string | null
  fileName: string
  mimeType?: string
  size?: number
  createdAt: string
}

export interface FileUploadInput {
  title: string
  description?: string
  /** Valores da tela: PDF | IMAGE | DOCUMENT | PLANO (anexo de plano). */
  type: 'PDF' | 'IMAGE' | 'DOCUMENT' | 'PLANO'
  /** Categoria da foto (Frente/Lado/Costas/Outro), só quando type=IMAGE. */
  category?: string
  /** Categoria do documento (Avaliação/Exame/...), só quando não é foto. */
  documentCategory?: string
  file: File
  assessmentId?: string
  /** Plano alimentar ao qual o arquivo é anexado (foto/PDF do plano). */
  mealPlanId?: string
}

// ---------------------------------------------------------------------------
// Arquivos (backend, multipart): campo do arquivo "arquivo" + metadados
// { titulo, descricao?, tipo: PLANO|DOCUMENTO|FOTO,
//   categoriaFoto?: FRENTE|COSTAS|LATERAL|OUTRA (obrigatória se tipo=FOTO),
//   categoriaDocumento?: texto livre (ex.: Avaliação, Exame, Receita),
//   data?, studentId, assessmentId? }.
// Resposta: objeto Prisma cru (titulo, descricao, tipo, categoriaFoto,
// categoriaDocumento, caminho, nomeOriginal, mimeType, tamanhoBytes,
// data, createdAt).
// ---------------------------------------------------------------------------
type RawFile = {
  id: string
  studentId: string
  titulo?: string
  title?: string
  descricao?: string | null
  description?: string
  tipo?: string
  type?: string
  categoriaFoto?: string | null
  categoriaDocumento?: string | null
  mealPlanId?: string | null
  category?: string
  caminho?: string
  nomeOriginal?: string
  fileName?: string
  mimeType?: string
  tamanhoBytes?: number
  size?: number
  createdAt: string
}

const CATEGORIA_FOTO_DISPLAY: Record<string, string> = {
  FRENTE: 'Frente',
  COSTAS: 'Costas',
  LATERAL: 'Lado',
  OUTRA: 'Outro',
}

const CATEGORIA_FOTO_ENUM: Record<string, 'FRENTE' | 'COSTAS' | 'LATERAL' | 'OUTRA'> = {
  FRENTE: 'FRENTE',
  COSTAS: 'COSTAS',
  LADO: 'LATERAL',
  LATERAL: 'LATERAL',
  OUTRO: 'OUTRA',
  OUTRA: 'OUTRA',
}

function mapFile(raw: RawFile): FileItem {
  const photoCategory = raw.categoriaFoto ? (CATEGORIA_FOTO_DISPLAY[raw.categoriaFoto] ?? raw.categoriaFoto) : ''
  return {
    id: raw.id,
    studentId: raw.studentId,
    title: raw.titulo ?? raw.title ?? '',
    description: raw.descricao ?? raw.description ?? undefined,
    type: raw.tipo ?? raw.type ?? '',
    category: photoCategory || raw.categoriaDocumento || raw.category || '',
    documentCategory: raw.categoriaDocumento ?? undefined,
    mealPlanId: raw.mealPlanId ?? undefined,
    fileName: raw.nomeOriginal ?? raw.fileName ?? '',
    mimeType: raw.mimeType,
    size: raw.tamanhoBytes ?? raw.size,
    createdAt: raw.createdAt,
  }
}

function buildFileFormData(studentId: string, input: FileUploadInput): FormData {
  // PLANO (anexo de plano em PDF) vai como tipo PLANO; imagem vai como FOTO;
  // PDF/DOCUMENTO genéricos vão como DOCUMENTO (comportamento anterior).
  const tipo = input.type === 'IMAGE' ? 'FOTO' : input.type === 'PLANO' ? 'PLANO' : 'DOCUMENTO'
  const form = new FormData()
  form.append('arquivo', input.file)
  form.append('titulo', input.title.trim())
  if (input.description?.trim()) form.append('descricao', input.description.trim())
  form.append('tipo', tipo)
  if (tipo === 'FOTO') {
    const cat = input.category ? CATEGORIA_FOTO_ENUM[input.category.trim().toUpperCase()] : undefined
    form.append('categoriaFoto', cat ?? 'OUTRA')
  } else if (input.documentCategory?.trim()) {
    form.append('categoriaDocumento', input.documentCategory.trim())
  }
  form.append('studentId', studentId)
  if (input.assessmentId) form.append('assessmentId', input.assessmentId)
  if (input.mealPlanId) form.append('mealPlanId', input.mealPlanId)
  return form
}

export interface Settings {
  professionalName: string
  crn?: string
  phone?: string
  email?: string
  clinicName?: string
  address?: string
  logoUrl?: string
  fotoUrl?: string
  pdfFooter?: string
}

// ---------------------------------------------------------------------------
// Configurações (backend, em português):
//   GET/PUT /settings -> { nomeProfissional, crn, nomeClinica, endereco,
//   telefone, email, fotoUrl, logoUrl, dadosPdf, rodape }.
// ---------------------------------------------------------------------------
type RawSettings = {
  nomeProfissional?: string | null
  professionalName?: string
  crn?: string | null
  nomeClinica?: string | null
  clinicName?: string
  endereco?: string | null
  address?: string
  telefone?: string | null
  phone?: string
  email?: string | null
  fotoUrl?: string | null
  logoUrl?: string | null
  dadosPdf?: string | null
  pdfFooter?: string
  rodape?: string | null
}

function mapSettings(raw: RawSettings): Settings {
  return {
    professionalName: raw.nomeProfissional ?? raw.professionalName ?? '',
    crn: raw.crn ?? undefined,
    phone: raw.telefone ?? raw.phone ?? undefined,
    email: raw.email ?? undefined,
    clinicName: raw.nomeClinica ?? raw.clinicName ?? undefined,
    address: raw.endereco ?? raw.address ?? undefined,
    logoUrl: raw.logoUrl ?? undefined,
    fotoUrl: raw.fotoUrl ?? undefined,
    pdfFooter: raw.dadosPdf ?? raw.pdfFooter ?? raw.rodape ?? undefined,
  }
}

function mapSettingsInput(body: Partial<Settings>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (body.professionalName !== undefined) out.nomeProfissional = body.professionalName.trim()
  if (body.crn !== undefined) out.crn = body.crn?.trim() || undefined
  if (body.clinicName !== undefined) out.nomeClinica = body.clinicName?.trim() || undefined
  if (body.address !== undefined) out.endereco = body.address?.trim() || undefined
  if (body.phone !== undefined) out.telefone = body.phone?.trim() || undefined
  if (body.email !== undefined) out.email = body.email?.trim() || undefined
  if (body.fotoUrl !== undefined) out.fotoUrl = body.fotoUrl?.trim() || undefined
  if (body.logoUrl !== undefined) out.logoUrl = body.logoUrl?.trim() || undefined
  if (body.pdfFooter !== undefined) out.dadosPdf = body.pdfFooter?.trim() || undefined
  return out
}

export interface DashboardData {
  totalStudents: number
  activeStudents: number
  inactiveStudents: number
  totalAssessments: number
  assessmentsByMonth: { month: string; count: number }[]
  recentAssessments: Assessment[]
  studentsWithoutAssessment: Student[]
}

// ---------------------------------------------------------------------------
// Endpoints — exatamente os definidos pela API
// ---------------------------------------------------------------------------
export const authApi = {
  // Envia os campos em português que o backend (zod) exige e mapeia a
  // resposta { token, usuario } para o AuthResponse do frontend.
  // setup não devolve token: só cria a conta; a sessão começa no login.
  setup: (body: { name: string; email: string; password: string }) =>
    api.post<SetupResponse>('/auth/setup', { nome: body.name, email: body.email, senha: body.password }),
  setupStatus: () => api.get<{ setupDone: boolean }>('/auth/setup-status'),
  login: async (body: { email: string; password: string }) =>
    mapAuthResponse(
      await api.post<BackendAuthResponse>('/auth/login', { email: body.email, senha: body.password }),
    ),
  loginStudent: async (body: { email: string; password: string }) =>
    mapAuthResponse(
      await api.post<BackendAuthResponse>('/auth/login-aluno', { email: body.email, senha: body.password }),
    ),
  /** Login único (nutricionista ou aluno) — POST /auth/entrar. */
  loginUnificado: async (body: { email: string; password: string }) =>
    mapAuthResponse(
      await api.post<BackendAuthResponse>('/auth/entrar', { email: body.email, senha: body.password }),
    ),
  forgotPassword: async (body: { email: string; tipo?: 'NUTRICIONISTA' | 'ALUNO' }) =>
    mapMessageResponse(await api.post<BackendMessageResponse>('/auth/forgot-password', body)),
  resetPassword: async (body: { token: string; password: string }) =>
    mapMessageResponse(
      await api.post<BackendMessageResponse>('/auth/reset-password', { token: body.token, novaSenha: body.password }),
    ),
  changePassword: async (body: { currentPassword: string; newPassword: string }) =>
    mapMessageResponse(
      await api.post<BackendMessageResponse>('/auth/change-password', {
        senhaAtual: body.currentPassword,
        novaSenha: body.newPassword,
      }),
    ),
}

export const studentsApi = {
  list: async () => (await api.get<RawStudent[]>('/students')).map(mapStudent),
  get: async (id: string) => mapStudent(await api.get<RawStudent>(`/students/${id}`)),
  getMe: async () => mapStudent(await api.get<RawStudent>('/students/me')),
  create: async (body: StudentInput) =>
    mapStudent(await api.post<RawStudent>('/students', mapStudentInput(body))),
  update: async (id: string, body: Partial<StudentInput>) =>
    mapStudent(await api.put<RawStudent>(`/students/${id}`, mapStudentInput(body, true))),
  remove: (id: string) => api.delete<void>(`/students/${id}`),
}

// Papel do usuário logado (guardado no login). O backend exige studentId
// nas listagens de avaliações/planos/arquivos para o nutricionista, mas
// força o próprio id para o aluno — por isso as listagens sem studentId
// precisam de caminhos diferentes por papel.
function storedRole(): Role | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (!raw) return null
    const u = JSON.parse(raw) as User
    return u.role ?? null
  } catch {
    return null
  }
}

/**
 * Lista "de todos os alunos" para o nutricionista: o backend não tem
 * endpoint de listar tudo (exige studentId), então busca os alunos e
 * lista por aluno, juntando e ordenando. Para o aluno, a chamada direta
 * já devolve só os dele.
 */
async function listAllForNutritionist<T>(
  fetchOne: (studentId: string) => Promise<T[]>,
  sortBy: (a: T, b: T) => number,
): Promise<T[]> {
  const students = await studentsApi.list()
  if (students.length === 0) return []
  const lists = await Promise.all(students.map((s) => fetchOne(s.id).catch(() => [] as T[])))
  return lists.flat().sort(sortBy)
}

const byDateDesc = (a: { date?: string; createdAt?: string }, b: { date?: string; createdAt?: string }) =>
  new Date(b.date ?? b.createdAt ?? 0).getTime() - new Date(a.date ?? a.createdAt ?? 0).getTime()

export const assessmentsApi = {
  list: async (studentId?: string) => {
    if (studentId) return api.get<Assessment[]>(`/assessments?studentId=${encodeURIComponent(studentId)}`)
    if (storedRole() === 'STUDENT') return api.get<Assessment[]>('/assessments')
    return listAllForNutritionist<Assessment>(
      (sid) => api.get<Assessment[]>(`/assessments?studentId=${encodeURIComponent(sid)}`),
      byDateDesc,
    )
  },
  get: (id: string) => api.get<Assessment>(`/assessments/${id}`),
  create: async (body: AssessmentInput) =>
    api.post<Assessment>('/assessments', mapAssessmentInput(body)),
  update: async (id: string, body: Partial<AssessmentInput>) =>
    api.put<Assessment>(`/assessments/${id}`, mapAssessmentInput(body)),
  remove: (id: string) => api.delete<void>(`/assessments/${id}`),
  compare: (studentId: string, a: string, b: string) =>
    api.get<CompareResult>(`/assessments/compare?studentId=${encodeURIComponent(studentId)}&a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`),
}

export const mealPlansApi = {
  list: async (studentId?: string) => {
    if (studentId) return (await api.get<RawMealPlan[]>(`/meal-plans?studentId=${encodeURIComponent(studentId)}`)).map(mapMealPlan)
    if (storedRole() === 'STUDENT') return (await api.get<RawMealPlan[]>('/meal-plans')).map(mapMealPlan)
    return listAllForNutritionist<MealPlan>(
      async (sid) => (await api.get<RawMealPlan[]>(`/meal-plans?studentId=${encodeURIComponent(sid)}`)).map(mapMealPlan),
      byDateDesc,
    )
  },
  get: async (id: string) => mapMealPlan(await api.get<RawMealPlan>(`/meal-plans/${id}`)),
  create: async (body: MealPlanInput) =>
    mapMealPlan(await api.post<RawMealPlan>('/meal-plans', mapMealPlanInput(body))),
  update: async (id: string, body: Partial<MealPlanInput>) =>
    mapMealPlan(await api.put<RawMealPlan>(`/meal-plans/${id}`, mapMealPlanInput(body, true))),
  remove: (id: string) => api.delete<void>(`/meal-plans/${id}`),
}

export const filesApi = {
  list: async (studentId?: string) => {
    if (studentId) return (await api.get<RawFile[]>(`/files?studentId=${encodeURIComponent(studentId)}`)).map(mapFile)
    if (storedRole() === 'STUDENT') return (await api.get<RawFile[]>('/files')).map(mapFile)
    return listAllForNutritionist<FileItem>(
      async (sid) => (await api.get<RawFile[]>(`/files?studentId=${encodeURIComponent(sid)}`)).map(mapFile),
      byDateDesc,
    )
  },
  upload: async (studentId: string, input: FileUploadInput) =>
    mapFile(await api.upload<RawFile>(`/files?studentId=${encodeURIComponent(studentId)}`, buildFileFormData(studentId, input))),
  /** Arquivos anexados a um plano alimentar (?mealPlanId=). */
  listByMealPlan: async (mealPlanId: string) =>
    (await api.get<RawFile[]>(`/files?mealPlanId=${encodeURIComponent(mealPlanId)}`)).map(mapFile),
  download: (id: string) => api.download(`/files/${id}/download`),
  downloadUrl: (id: string) => api.downloadUrl(`/files/${id}/download`),
  remove: (id: string) => api.delete<void>(`/files/${id}`),
}

export const settingsApi = {
  get: async () => mapSettings(await api.get<RawSettings>('/settings')),
  update: async (body: Partial<Settings>) =>
    mapSettings(await api.put<RawSettings>('/settings', mapSettingsInput(body))),
}

export const dashboardApi = {
  // O backend já devolve os totais e o gráfico nos campos em inglês
  // (totalStudents, assessmentsByMonth...) e as avaliações serializadas
  // no formato do frontend — leitura direta.
  get: () => api.get<DashboardData>('/dashboard'),
}
