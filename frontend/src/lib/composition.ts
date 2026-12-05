// Cálculo automático da composição corporal — mesmas fórmulas do backend
// (backend/src/utils/composicao.ts). Veja o cabeçalho daquele arquivo para
// as referências das fórmulas (Jackson & Pollock + Siri, Mifflin-St Jeor,
// CMB/AMB/AGB de Frisancho/Heymsfield) e seus limites. Nenhum valor é
// inventado: sem os dados necessários, o indicador fica "aguardando dados".
import type { Circumferences, Skinfolds } from './api'

export type SexoCalculo = 'M' | 'F' | null

export function normalizarSexo(sexo: unknown): SexoCalculo {
  if (typeof sexo !== 'string') return null
  const s = sexo.trim().toUpperCase()
  if (s === 'MASCULINO' || s === 'M' || s === 'HOMEM' || s === 'MALE') return 'M'
  if (s === 'FEMININO' || s === 'F' || s === 'MULHER' || s === 'FEMALE') return 'F'
  return null
}

/** Idade completa em anos na data da avaliação. */
export function calcAge(birthDate?: string | null, refDate?: string | null): number | null {
  if (!birthDate) return null
  const nasc = new Date(birthDate)
  const ref = refDate ? new Date(refDate) : new Date()
  if (Number.isNaN(nasc.getTime()) || Number.isNaN(ref.getTime())) return null
  let idade = ref.getFullYear() - nasc.getFullYear()
  const mes = ref.getMonth() - nasc.getMonth()
  if (mes < 0 || (mes === 0 && ref.getDate() < nasc.getDate())) idade -= 1
  return idade >= 0 ? idade : null
}

export interface EntradasComposicao {
  pesoKg?: number | null
  alturaCm?: number | null
  idade?: number | null
  sexo?: unknown
  cintura?: number | null
  quadril?: number | null
  bracoDireito?: number | null
  bracoEsquerdo?: number | null
  dobras?: Partial<Skinfolds>
  percentualGorduraManual?: number | null
}

export type FonteGordura = 'bioimpedancia' | 'jackson-pollock' | null

export interface ComposicaoCalculada {
  somaDobras: number | null
  rcq: number | null
  percentualGordura: number | null
  gorduraFonte: FonteGordura
  gorduraProtocolo: '7 dobras' | '3 dobras' | null
  percentualMassaMagra: number | null
  massaGordaKg: number | null
  massaMagraKg: number | null
  cmbDireito: number | null
  cmbEsquerdo: number | null
  mediaCmb: number | null
  ambDireito: number | null
  ambEsquerdo: number | null
  mediaAmb: number | null
  agbDireito: number | null
  agbEsquerdo: number | null
  mediaAgb: number | null
  tmbKcal: number | null
  /** Densidade corporal (g/cm³), com 4 casas decimais. */
  densidadeCorporal: number | null
  /** De onde veio a densidade: Jackson & Pollock ou Siri inversa. */
  densidadeFonte: 'jackson-pollock' | 'siri-inversa' | null
}

const arred2 = (v: number): number => Number(v.toFixed(2))
/** Densidade corporal: sempre com 4 casas decimais (ex.: 1,0645). */
const arred4 = (v: number): number => Number(v.toFixed(4))
const positivo = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0
const definido = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v)

function somarDobras(d: Partial<Skinfolds>): { soma: number | null; preenchidas: number } {
  const valores = [d.triceps, d.biceps, d.subscapular, d.suprailiac, d.abdominal, d.thigh, d.chest, d.axilarMedia].filter(definido)
  if (valores.length === 0) return { soma: null, preenchidas: 0 }
  return { soma: arred2(valores.reduce((acc, v) => acc + v, 0)), preenchidas: valores.length }
}

function densidadeJacksonPollock(
  d: Partial<Skinfolds>,
  idade: number,
  sexo: SexoCalculo,
): { densidade: number; protocolo: '7 dobras' | '3 dobras' } | null {
  if (sexo === null) return null
  const sete = [d.chest, d.axilarMedia, d.triceps, d.subscapular, d.abdominal, d.suprailiac, d.thigh]
  if (sete.every(definido)) {
    const s = sete.reduce((acc, v) => acc + (v as number), 0)
    const densidade =
      sexo === 'M'
        ? 1.112 - 0.00043499 * s + 0.00000055 * s * s - 0.00028826 * idade
        : 1.097 - 0.00046971 * s + 0.00000056 * s * s - 0.00012828 * idade
    return { densidade, protocolo: '7 dobras' }
  }
  const tres = sexo === 'M' ? [d.chest, d.abdominal, d.thigh] : [d.triceps, d.suprailiac, d.thigh]
  if (tres.every(definido)) {
    const s = tres.reduce((acc, v) => acc + (v as number), 0)
    const densidade =
      sexo === 'M'
        ? 1.10938 - 0.0008267 * s + 0.0000016 * s * s - 0.0002574 * idade
        : 1.0994921 - 0.0009929 * s + 0.0000023 * s * s - 0.0001392 * idade
    return { densidade, protocolo: '3 dobras' }
  }
  return null
}

function cmbDoLado(circBraco: number | null | undefined, tricipital: number | null | undefined): number | null {
  if (!positivo(circBraco) || !positivo(tricipital)) return null
  return arred2(circBraco - (Math.PI * tricipital) / 10)
}

function mediaDois(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return null
  return arred2((a + b) / 2)
}

export function calcularComposicao(e: EntradasComposicao): ComposicaoCalculada {
  const dobras = e.dobras ?? {}
  const sexo = normalizarSexo(e.sexo)
  const idade = typeof e.idade === 'number' && Number.isFinite(e.idade) && e.idade > 0 ? e.idade : null
  const peso = positivo(e.pesoKg) ? (e.pesoKg as number) : null

  const { soma } = somarDobras(dobras)
  const rcq = positivo(e.cintura) && positivo(e.quadril) ? arred2((e.cintura as number) / (e.quadril as number)) : null

  // Densidade de Jackson & Pollock (7 ou 3 dobras): é o valor
  // intermediário do % de gordura e também a densidade corporal.
  const jp = idade !== null ? densidadeJacksonPollock(dobras, idade, sexo) : null

  let percentualGordura: number | null = null
  let gorduraFonte: FonteGordura = null
  let gorduraProtocolo: '7 dobras' | '3 dobras' | null = null
  if (positivo(e.percentualGorduraManual)) {
    percentualGordura = arred2(e.percentualGorduraManual as number)
    gorduraFonte = 'bioimpedancia'
  } else if (jp !== null && jp.densidade > 0) {
    percentualGordura = arred2(495 / jp.densidade - 450)
    gorduraFonte = 'jackson-pollock'
    gorduraProtocolo = jp.protocolo
  }

  // Densidade corporal: Jackson & Pollock quando há dobras suficientes;
  // sem elas, a equação inversa de Siri a partir do % de gordura
  // (manual, por bioimpedância). Sem os dados necessários, fica vazia.
  let densidadeCorporal: number | null = null
  let densidadeFonte: 'jackson-pollock' | 'siri-inversa' | null = null
  if (jp !== null && jp.densidade > 0) {
    densidadeCorporal = arred4(jp.densidade)
    densidadeFonte = 'jackson-pollock'
  } else if (percentualGordura !== null && percentualGordura > 0 && percentualGordura < 100) {
    densidadeCorporal = arred4(495 / (percentualGordura + 450))
    densidadeFonte = 'siri-inversa'
  }

  const percentualMassaMagra = percentualGordura !== null ? arred2(100 - percentualGordura) : null
  const massaGordaKg = peso !== null && percentualGordura !== null ? arred2((peso * percentualGordura) / 100) : null
  const massaMagraKg = peso !== null && massaGordaKg !== null ? arred2(peso - massaGordaKg) : null

  const cmbDireito = cmbDoLado(e.bracoDireito, dobras.triceps)
  const cmbEsquerdo = cmbDoLado(e.bracoEsquerdo, dobras.triceps)
  const mediaCmb = mediaDois(cmbDireito, cmbEsquerdo)

  const correcaoAmb = sexo === 'M' ? 10 : sexo === 'F' ? 6.5 : 0
  const ambDoLado = (cmb: number | null): number | null => {
    if (cmb === null) return null
    return arred2((cmb * cmb) / (4 * Math.PI) - correcaoAmb)
  }
  const ambDireito = ambDoLado(cmbDireito)
  const ambEsquerdo = ambDoLado(cmbEsquerdo)
  const mediaAmb = mediaDois(ambDireito, ambEsquerdo)

  const agbDoLado = (circBraco: number | null | undefined, amb: number | null): number | null => {
    if (!positivo(circBraco) || amb === null) return null
    return arred2(((circBraco as number) * (circBraco as number)) / (4 * Math.PI) - amb)
  }
  const agbDireito = agbDoLado(e.bracoDireito, ambDireito)
  const agbEsquerdo = agbDoLado(e.bracoEsquerdo, ambEsquerdo)
  const mediaAgb = mediaDois(agbDireito, agbEsquerdo)

  const tmbKcal =
    peso !== null && positivo(e.alturaCm) && idade !== null && sexo !== null
      ? Math.round(10 * peso + 6.25 * (e.alturaCm as number) - 5 * idade + (sexo === 'M' ? 5 : -161))
      : null

  return {
    somaDobras: soma, rcq, percentualGordura, gorduraFonte, gorduraProtocolo,
    percentualMassaMagra, massaGordaKg, massaMagraKg,
    cmbDireito, cmbEsquerdo, mediaCmb, ambDireito, ambEsquerdo, mediaAmb,
    agbDireito, agbEsquerdo, mediaAgb, tmbKcal, densidadeCorporal, densidadeFonte,
  }
}

/** Resolve a circunferência do braço de cada lado: relaxado > contraído. */
export function resolverBraco(c: Circumferences | undefined, lado: 'direito' | 'esquerdo'): number | null {
  if (!c) return null
  const relaxado = lado === 'direito' ? c.rightArmRelaxed : c.leftArmRelaxed
  const contraido = lado === 'direito' ? c.rightArmFlexed : c.leftArmFlexed
  return positivo(relaxado) ? (relaxado as number) : positivo(contraido) ? (contraido as number) : null
}

/** O que ainda falta para cada indicador — usado no painel do formulário. */
export function faltandoPara(e: EntradasComposicao): Record<string, string[]> {
  const dobras = e.dobras ?? {}
  const sexo = normalizarSexo(e.sexo)
  const idadeOk = typeof e.idade === 'number' && e.idade > 0
  const nomesDobras: [keyof Skinfolds, string][] = [
    ['chest', 'dobra peitoral'],
    ['axilarMedia', 'dobra axilar média'],
    ['triceps', 'dobra tricipital'],
    ['subscapular', 'dobra subescapular'],
    ['abdominal', 'dobra abdominal'],
    ['suprailiac', 'dobra suprailíaca'],
    ['thigh', 'dobra da coxa'],
  ]
  const faltamDobras = nomesDobras.filter(([k]) => !definido(dobras[k])).map(([, nome]) => nome)
  const chaves3 = sexo === 'M' ? (['chest', 'abdominal', 'thigh'] as const) : (['triceps', 'suprailiac', 'thigh'] as const)
  const faltam3 = chaves3.filter((k) => !definido(dobras[k])).map((k) => nomesDobras.find(([kk]) => kk === k)?.[1] ?? k)
  const faltamGordura: string[] = []
  if (!positivo(e.percentualGorduraManual)) {
    if (sexo === null) faltamGordura.push('sexo do aluno (masculino/feminino)')
    if (!idadeOk) faltamGordura.push('idade (data de nascimento)')
    if (faltamDobras.length > 0 && faltam3.length > 0) {
      faltamGordura.push(
        `dobras do protocolo de 7 dobras (faltam: ${faltamDobras.join(', ')}) ou de 3 dobras (faltam: ${faltam3.join(', ')})`,
      )
    }
    if (faltamGordura.length === 0) faltamGordura.push('dobras cutâneas')
  }
  return {
    somaDobras: somarDobras(dobras).preenchidas === 0 ? ['ao menos uma dobra cutânea'] : [],
    rcq: [...(positivo(e.cintura) ? [] : ['cintura']), ...(positivo(e.quadril) ? [] : ['quadril'])],
    percentualGordura: faltamGordura,
    densidadeCorporal: positivo(e.percentualGorduraManual) ? [] : faltamGordura,
    percentualMassaMagra: faltamGordura,
    massaGordaKg: [...(positivo(e.pesoKg) ? [] : ['peso']), ...faltamGordura],
    massaMagraKg: [...(positivo(e.pesoKg) ? [] : ['peso']), ...faltamGordura],
    cmbDireito: [
      ...(positivo(e.bracoDireito) ? [] : ['braço direito (relaxado)']),
      ...(positivo(dobras.triceps) ? [] : ['dobra tricipital']),
    ],
    cmbEsquerdo: [
      ...(positivo(e.bracoEsquerdo) ? [] : ['braço esquerdo (relaxado)']),
      ...(positivo(dobras.triceps) ? [] : ['dobra tricipital']),
    ],
    ambDireito: [
      ...(positivo(e.bracoDireito) ? [] : ['braço direito (relaxado)']),
      ...(positivo(dobras.triceps) ? [] : ['dobra tricipital']),
    ],
    ambEsquerdo: [
      ...(positivo(e.bracoEsquerdo) ? [] : ['braço esquerdo (relaxado)']),
      ...(positivo(dobras.triceps) ? [] : ['dobra tricipital']),
    ],
    agbDireito: [
      ...(positivo(e.bracoDireito) ? [] : ['braço direito (relaxado)']),
      ...(positivo(dobras.triceps) ? [] : ['dobra tricipital']),
    ],
    agbEsquerdo: [
      ...(positivo(e.bracoEsquerdo) ? [] : ['braço esquerdo (relaxado)']),
      ...(positivo(dobras.triceps) ? [] : ['dobra tricipital']),
    ],
    tmbKcal: [
      ...(positivo(e.pesoKg) ? [] : ['peso']),
      ...(positivo(e.alturaCm) ? [] : ['altura']),
      ...(idadeOk ? [] : ['idade (data de nascimento)']),
      ...(sexo === null ? ['sexo do aluno (masculino/feminino)'] : []),
    ],
  }
}

export interface LinhaCalculo {
  chave: keyof ComposicaoCalculada | 'mediaCmb' | 'mediaAmb' | 'mediaAgb'
  rotulo: string
  valor: number | null
  unidade: string
  formula: string
  faltando: string[]
  origem: 'automático' | 'manual' | 'aguardando dados'
}

/** Linhas do painel de cálculo em tempo real do formulário. */
export function descreverComposicao(e: EntradasComposicao): LinhaCalculo[] {
  const c = calcularComposicao(e)
  const f = faltandoPara(e)
  const mediaFaltando = (a: string[], b: string[]): string[] => {
    const unicos = [...new Set([...a, ...b])]
    return unicos
  }
  const origemGordura =
    c.gorduraFonte === 'bioimpedancia'
      ? 'manual'
      : c.gorduraFonte === 'jackson-pollock'
        ? 'automático'
        : 'aguardando dados'
  return [
    { chave: 'somaDobras', rotulo: 'Soma das dobras', valor: c.somaDobras, unidade: 'mm', formula: 'Soma das dobras cutâneas preenchidas', faltando: f.somaDobras, origem: c.somaDobras !== null ? 'automático' : 'aguardando dados' },
    { chave: 'rcq', rotulo: 'RCQ', valor: c.rcq, unidade: '', formula: 'RCQ = cintura ÷ quadril', faltando: f.rcq, origem: c.rcq !== null ? 'automático' : 'aguardando dados' },
    { chave: 'percentualGordura', rotulo: '% de gordura corporal', valor: c.percentualGordura, unidade: '%', formula: c.gorduraFonte === 'bioimpedancia' ? 'Valor manual da bioimpedância (tem prioridade)' : c.gorduraProtocolo ? `Jackson & Pollock (${c.gorduraProtocolo}) + Siri: % gordura = (495 ÷ densidade) − 450` : 'Jackson & Pollock + Siri: % gordura = (495 ÷ densidade) − 450', faltando: f.percentualGordura, origem: origemGordura as LinhaCalculo['origem'] },
    { chave: 'densidadeCorporal', rotulo: 'Densidade corporal', valor: c.densidadeCorporal, unidade: 'g/cm³', formula: c.densidadeFonte === 'jackson-pollock' ? `Jackson & Pollock (${c.gorduraProtocolo ?? '7 ou 3 dobras'}): densidade corporal (g/cm³)` : c.densidadeFonte === 'siri-inversa' ? 'Siri inversa: densidade = 495 ÷ (% de gordura + 450)' : 'Jackson & Pollock (dobras) ou Siri inversa (% de gordura manual)', faltando: f.densidadeCorporal, origem: c.densidadeCorporal !== null ? 'automático' : 'aguardando dados' },
    { chave: 'percentualMassaMagra', rotulo: '% de massa magra', valor: c.percentualMassaMagra, unidade: '%', formula: '% massa magra = 100 − % de gordura', faltando: f.percentualMassaMagra, origem: c.percentualMassaMagra !== null ? 'automático' : 'aguardando dados' },
    { chave: 'massaGordaKg', rotulo: 'Massa de gordura', valor: c.massaGordaKg, unidade: 'kg', formula: 'Massa gorda = peso × % de gordura ÷ 100', faltando: f.massaGordaKg, origem: c.massaGordaKg !== null ? 'automático' : 'aguardando dados' },
    { chave: 'massaMagraKg', rotulo: 'Massa magra', valor: c.massaMagraKg, unidade: 'kg', formula: 'Massa magra = peso − massa de gordura', faltando: f.massaMagraKg, origem: c.massaMagraKg !== null ? 'automático' : 'aguardando dados' },
    { chave: 'cmbDireito', rotulo: 'CMB direito', valor: c.cmbDireito, unidade: 'cm', formula: 'CMB = circ. do braço − π × dobra tricipital ÷ 10', faltando: f.cmbDireito, origem: c.cmbDireito !== null ? 'automático' : 'aguardando dados' },
    { chave: 'cmbEsquerdo', rotulo: 'CMB esquerdo', valor: c.cmbEsquerdo, unidade: 'cm', formula: 'CMB = circ. do braço − π × dobra tricipital ÷ 10', faltando: f.cmbEsquerdo, origem: c.cmbEsquerdo !== null ? 'automático' : 'aguardando dados' },
    { chave: 'mediaCmb', rotulo: 'Média dos dois CMB', valor: c.mediaCmb, unidade: 'cm', formula: 'Média do CMB direito e esquerdo', faltando: mediaFaltando(f.cmbDireito, f.cmbEsquerdo), origem: c.mediaCmb !== null ? 'automático' : 'aguardando dados' },
    { chave: 'ambDireito', rotulo: 'AMB direito', valor: c.ambDireito, unidade: 'cm²', formula: 'AMB = CMB² ÷ (4π) − correção (10 homens / 6,5 mulheres)', faltando: f.ambDireito, origem: c.ambDireito !== null ? 'automático' : 'aguardando dados' },
    { chave: 'ambEsquerdo', rotulo: 'AMB esquerdo', valor: c.ambEsquerdo, unidade: 'cm²', formula: 'AMB = CMB² ÷ (4π) − correção (10 homens / 6,5 mulheres)', faltando: f.ambEsquerdo, origem: c.ambEsquerdo !== null ? 'automático' : 'aguardando dados' },
    { chave: 'mediaAmb', rotulo: 'Média dos dois AMB', valor: c.mediaAmb, unidade: 'cm²', formula: 'Média do AMB direito e esquerdo', faltando: mediaFaltando(f.ambDireito, f.ambEsquerdo), origem: c.mediaAmb !== null ? 'automático' : 'aguardando dados' },
    { chave: 'agbDireito', rotulo: 'AGB direito', valor: c.agbDireito, unidade: 'cm²', formula: 'AGB = circ. do braço² ÷ (4π) − AMB', faltando: f.agbDireito, origem: c.agbDireito !== null ? 'automático' : 'aguardando dados' },
    { chave: 'agbEsquerdo', rotulo: 'AGB esquerdo', valor: c.agbEsquerdo, unidade: 'cm²', formula: 'AGB = circ. do braço² ÷ (4π) − AMB', faltando: f.agbEsquerdo, origem: c.agbEsquerdo !== null ? 'automático' : 'aguardando dados' },
    { chave: 'mediaAgb', rotulo: 'Média dos dois AGB', valor: c.mediaAgb, unidade: 'cm²', formula: 'Média do AGB direito e esquerdo', faltando: mediaFaltando(f.agbDireito, f.agbEsquerdo), origem: c.mediaAgb !== null ? 'automático' : 'aguardando dados' },
    { chave: 'tmbKcal', rotulo: 'Taxa metabólica basal (TMB)', valor: c.tmbKcal, unidade: 'kcal', formula: 'Mifflin-St Jeor: 10×peso + 6,25×altura − 5×idade + 5 (homens) / − 161 (mulheres)', faltando: f.tmbKcal, origem: c.tmbKcal !== null ? 'automático' : 'aguardando dados' },
  ]
}
