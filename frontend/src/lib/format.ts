// Formatação pt-BR
export function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('pt-BR')
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function formatMonthLabel(value: string): string {
  // Aceita "2026-12" ou ISO
  const d = value.length === 7 ? new Date(`${value}-01T00:00:00`) : new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
}

export function formatKg(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`
}

export function formatCm(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} cm`
}

export function formatPct(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
}

export function formatNumber(value?: number | null, digits = 2): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return value.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

/** Densidade corporal: sempre com 4 casas decimais (1,0645 g/cm³). */
export function formatDensity(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })} g/cm³`
}

/** RCQ e outros índices: sempre com 2 casas decimais (0,85 — nunca 0,9). */
export function formatRatio(value?: number | null, digits = 2): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes && bytes !== 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** IMC = peso (kg) / altura (m)^2. Altura em cm. */
export function calcBmi(weightKg?: number | null, heightCm?: number | null): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null
  const h = heightCm / 100
  return weightKg / (h * h)
}

export function bmiCategory(bmi?: number | null): string {
  if (bmi === undefined || bmi === null) return '—'
  if (bmi < 18.5) return 'Abaixo do peso'
  if (bmi < 25) return 'Peso adequado'
  if (bmi < 30) return 'Sobrepeso'
  if (bmi < 35) return 'Obesidade grau I'
  if (bmi < 40) return 'Obesidade grau II'
  return 'Obesidade grau III'
}

export function diffLabel(value?: number | null, unit = ''): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  const sign = value > 0 ? '+' : ''
  // Densidade corporal varia na 4ª casa decimal: sem 4 casas, a diferença some.
  const digits = unit === 'g/cm³' ? 4 : 2
  return `${sign}${value.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: unit === 'g/cm³' ? 4 : 0 })}${unit ? ` ${unit}` : ''}`
}

export function pctChange(from?: number | null, to?: number | null): number | null {
  if (!from || from === 0 || to === undefined || to === null) return null
  return ((to - from) / Math.abs(from)) * 100
}

export function daysSince(value?: string | null): number | null {
  if (!value) return null
  const d = new Date(value).getTime()
  if (Number.isNaN(d)) return null
  return Math.floor((Date.now() - d) / (1000 * 60 * 60 * 24))
}

export function toInputDate(value?: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value.slice(0, 10)
  return d.toISOString().slice(0, 10)
}
