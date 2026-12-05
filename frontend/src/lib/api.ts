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
    const msg =
      (data && typeof data === 'object' && ('message' in data || 'error' in data)
        ? String((data as Record<string, unknown>).message ?? (data as Record<string, unknown>).error)
        : null) || `Erro ${res.status}: ${res.statusText}`
    throw new ApiError(res.status, msg)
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
    return `${API_BASE}${path}`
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
  substitutions?: string
  createdAt: string
  updatedAt?: string
}

export type MealPlanInput = Omit<MealPlan, 'id' | 'createdAt' | 'updatedAt' | 'studentName'>

export interface FileItem {
  id: string
  studentId: string
  studentName?: string
  title: string
  description?: string
  type: string
  category: string
  fileName: string
  mimeType?: string
  size?: number
  createdAt: string
}

export interface Settings {
  professionalName: string
  crn?: string
  phone?: string
  email?: string
  clinicName?: string
  address?: string
  logoUrl?: string
  pdfFooter?: string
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
  setup: (body: { name: string; email: string; password: string }) =>
    api.post<AuthResponse>('/auth/setup', body),
  login: (body: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', body),
  loginStudent: (body: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login-aluno', body),
  forgotPassword: (body: { email: string }) =>
    api.post<{ message: string }>('/auth/forgot-password', body),
  resetPassword: (body: { token: string; password: string }) =>
    api.post<{ message: string }>('/auth/reset-password', body),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api.post<{ message: string }>('/auth/change-password', body),
}

export const studentsApi = {
  list: () => api.get<Student[]>('/students'),
  get: (id: string) => api.get<Student>(`/students/${id}`),
  getMe: () => api.get<Student>('/students/me'),
  create: (body: StudentInput) => api.post<Student>('/students', body),
  update: (id: string, body: Partial<StudentInput>) => api.put<Student>(`/students/${id}`, body),
  remove: (id: string) => api.delete<void>(`/students/${id}`),
}

export const assessmentsApi = {
  list: (studentId?: string) =>
    api.get<Assessment[]>(studentId ? `/assessments?studentId=${encodeURIComponent(studentId)}` : '/assessments'),
  get: (id: string) => api.get<Assessment>(`/assessments/${id}`),
  create: (body: AssessmentInput) => api.post<Assessment>('/assessments', body),
  update: (id: string, body: Partial<AssessmentInput>) => api.put<Assessment>(`/assessments/${id}`, body),
  remove: (id: string) => api.delete<void>(`/assessments/${id}`),
  compare: (studentId: string, a: string, b: string) =>
    api.get<CompareResult>(`/assessments/compare?studentId=${encodeURIComponent(studentId)}&a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`),
}

export const mealPlansApi = {
  list: (studentId?: string) =>
    api.get<MealPlan[]>(studentId ? `/meal-plans?studentId=${encodeURIComponent(studentId)}` : '/meal-plans'),
  get: (id: string) => api.get<MealPlan>(`/meal-plans/${id}`),
  create: (body: MealPlanInput) => api.post<MealPlan>('/meal-plans', body),
  update: (id: string, body: Partial<MealPlanInput>) => api.put<MealPlan>(`/meal-plans/${id}`, body),
  remove: (id: string) => api.delete<void>(`/meal-plans/${id}`),
}

export const filesApi = {
  list: (studentId?: string) =>
    api.get<FileItem[]>(studentId ? `/files?studentId=${encodeURIComponent(studentId)}` : '/files'),
  upload: (studentId: string, form: FormData) =>
    api.upload<FileItem>(`/files?studentId=${encodeURIComponent(studentId)}`, form),
  download: (id: string) => api.download(`/files/${id}/download`),
  downloadUrl: (id: string) => api.downloadUrl(`/files/${id}/download`),
  remove: (id: string) => api.delete<void>(`/files/${id}`),
}

export const settingsApi = {
  get: () => api.get<Settings>('/settings'),
  update: (body: Partial<Settings>) => api.put<Settings>('/settings', body),
}

export const dashboardApi = {
  get: () => api.get<DashboardData>('/dashboard'),
}
