import { Router } from "express";
import { z } from "zod";
import type { Assessment as PrismaAssessment } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { assertOwnStudent, authenticate, requireNutritionist } from "../lib/auth";
import { validateBody, validateParams, validateQuery } from "../middleware/validate";
import { AppError } from "../middleware/errorHandler";
import { calcularIdade, calcularImc, classificarImc } from "../utils/bmi";
import { calcularComposicao, type ComposicaoCalculada, type EntradasComposicao } from "../utils/composicao";

export const assessmentsRouter = Router();

const idParam = z.object({ id: z.string().min(1, "Informe o id.") });

const numero = z.number().positive("O valor deve ser maior que zero.").optional().nullable();

/** Circunferências (cm) — 20 medidas. Os campos genéricos "braço
 * direito/esquerdo" foram removidos: ficam só o braço relaxado e o
 * contraído de cada lado. Valores antigos continuam no banco, mas não
 * são aceitos em avaliações novas nem devolvidos pela API. */
const circunferencias = {
  pescoco: numero, ombros: numero, torax: numero, cintura: numero, abdomen: numero,
  quadril: numero,
  bracoRelaxadoDireito: numero, bracoRelaxadoEsquerdo: numero,
  bracoContraidoDireito: numero, bracoContraidoEsquerdo: numero,
  antebracoDireito: numero, antebracoEsquerdo: numero,
  punhoDireito: numero, punhoEsquerdo: numero,
  coxaDireita: numero, coxaEsquerda: numero,
  coxaProximalDireita: numero, coxaProximalEsquerda: numero,
  panturrilhaDireita: numero, panturrilhaEsquerda: numero,
};
const dobras = {
  tricipital: numero, bicipital: numero, subescapular: numero, suprailica: numero,
  abdominal: numero, coxa: numero, peitoral: numero, axilarMedia: numero,
};
/**
 * Composição corporal. Os valores destes campos são **calculados
 * automaticamente no servidor** (ver utils/composicao.ts) a partir de peso,
 * altura, idade, sexo, circunferências e dobras, no momento de salvar, e
 * recalculados na leitura para avaliações antigas. Eles continuam sendo
 * aceitos no corpo da requisição por compatibilidade, mas o valor calculado
 * tem precedência quando os dados permitem o cálculo — exceto o % de
 * gordura manual (bioimpedância), que tem prioridade sobre a estimativa por
 * dobras. A massa muscular e a água corporal foram REMOVIDAS da
 * composição corporal e NÃO estão aqui de propósito (assim como a
 * gordura visceral): não são aceitas em avaliações novas nem devolvidas
 * pela API. A densidade corporal é calculada automaticamente.
 */
const composicao = {
  percentualGordura: numero, massaGordaKg: numero, massaMagraKg: numero,
  tmbKcal: numero,
  percentualMassaMagra: numero, rcq: numero, somaDobras: numero,
  densidadeCorporal: numero,
  cmbDireito: numero, cmbEsquerdo: numero, mediaCmb: numero,
  ambDireito: numero, ambEsquerdo: numero, mediaAmb: numero,
  agbDireito: numero, agbEsquerdo: numero, mediaAgb: numero,
};

/**
 * Formato aninhado usado pelo frontend (chaves em inglês). Aceito junto com
 * o formato plano em português, para o mesmo endpoint servir aos dois.
 */
const circumferencesNested = z.object({
  neck: numero, shoulder: numero, chest: numero, waist: numero, abdomen: numero,
  hip: numero,
  rightArmRelaxed: numero, leftArmRelaxed: numero,
  rightArmFlexed: numero, leftArmFlexed: numero,
  rightForearm: numero, leftForearm: numero,
  rightWrist: numero, leftWrist: numero,
  rightThigh: numero, leftThigh: numero,
  rightThighProximal: numero, leftThighProximal: numero,
  rightCalf: numero, leftCalf: numero,
}).partial().optional();
const skinfoldsNested = z.object({
  triceps: numero, biceps: numero, subscapular: numero, suprailiac: numero,
  abdominal: numero, thigh: numero, chest: numero, axilarMedia: numero,
}).partial().optional();
const englishAliases = {
  weight: numero, height: numero,
  bodyFatPct: numero, fatMassKg: numero, leanMassKg: numero,
  basalMetabolicRate: numero,
  leanMassPct: numero, waistHipRatio: numero, skinfoldSum: numero, bodyDensity: numero,
  cmbRight: numero, cmbLeft: numero, cmbAvg: numero,
  ambRight: numero, ambLeft: numero, ambAvg: numero,
  agbRight: numero, agbLeft: numero, agbAvg: numero,
  notes: z.string().trim().optional(),
};

const createAssessmentSchema = z.object({
  studentId: z.string().min(1, "Informe o aluno."),
  data: z.coerce.date().optional(),
  date: z.coerce.date().optional(),
  pesoKg: z.number().positive("Informe um peso válido.").optional(),
  alturaCm: z.number().positive("Informe uma altura válida.").optional(),
  ...circunferencias,
  ...dobras,
  ...composicao,
  circumferences: circumferencesNested,
  skinfolds: skinfoldsNested,
  ...englishAliases,
  observacoes: z.string().trim().optional(),
});

const updateAssessmentSchema = z.object({
  data: z.coerce.date().optional(),
  date: z.coerce.date().optional(),
  pesoKg: z.number().positive().optional(),
  alturaCm: z.number().positive().optional(),
  ...circunferencias,
  ...dobras,
  ...composicao,
  circumferences: circumferencesNested,
  skinfolds: skinfoldsNested,
  ...englishAliases,
  observacoes: z.string().trim().nullable().optional(),
});

const compareQuerySchema = z.object({
  studentId: z.string().min(1, "Informe o aluno."),
  a: z.string().min(1, "Informe a primeira avaliação."),
  b: z.string().min(1, "Informe a segunda avaliação."),
});

type AssessmentInput = z.infer<typeof createAssessmentSchema>;

/** Primeiro valor definido (inclusive null, para permitir limpar um campo). */
function pick<T>(...values: (T | undefined)[]): T | undefined {
  for (const v of values) if (v !== undefined) return v;
  return undefined;
}

type PrismaAssessmentData = {
  pesoKg?: number | null;
  alturaCm?: number | null;
  pescoco?: number | null; ombros?: number | null; torax?: number | null;
  cintura?: number | null; abdomen?: number | null; quadril?: number | null;
  bracoRelaxadoDireito?: number | null; bracoRelaxadoEsquerdo?: number | null;
  bracoContraidoDireito?: number | null; bracoContraidoEsquerdo?: number | null;
  antebracoDireito?: number | null; antebracoEsquerdo?: number | null;
  punhoDireito?: number | null; punhoEsquerdo?: number | null;
  coxaDireita?: number | null; coxaEsquerda?: number | null;
  coxaProximalDireita?: number | null; coxaProximalEsquerda?: number | null;
  panturrilhaDireita?: number | null; panturrilhaEsquerda?: number | null;
  tricipital?: number | null; bicipital?: number | null; subescapular?: number | null;
  suprailica?: number | null; abdominal?: number | null; coxa?: number | null;
  peitoral?: number | null; axilarMedia?: number | null;
  percentualGordura?: number | null; massaGordaKg?: number | null;
  massaMagraKg?: number | null; tmbKcal?: number | null;
  percentualMassaMagra?: number | null; rcq?: number | null; somaDobras?: number | null;
  densidadeCorporal?: number | null;
  cmbDireito?: number | null; cmbEsquerdo?: number | null; mediaCmb?: number | null;
  ambDireito?: number | null; ambEsquerdo?: number | null; mediaAmb?: number | null;
  agbDireito?: number | null; agbEsquerdo?: number | null; mediaAgb?: number | null;
  observacoes?: string | null;
};

/** Converte o corpo da requisição (plano PT e/ou aninhado EN) para colunas Prisma. */
function normalizeAssessmentInput(input: unknown): PrismaAssessmentData {
  const dados = input as Record<string, any>;
  const circ = (dados.circumferences ?? {}) as Record<string, any>;
  const skin = (dados.skinfolds ?? {}) as Record<string, any>;
  return {
    pesoKg: pick(dados.pesoKg, dados.weight),
    alturaCm: pick(dados.alturaCm, dados.height),
    pescoco: pick(dados.pescoco, circ.neck),
    ombros: pick(dados.ombros, circ.shoulder),
    torax: pick(dados.torax, circ.chest),
    cintura: pick(dados.cintura, circ.waist),
    abdomen: pick(dados.abdomen, circ.abdomen),
    quadril: pick(dados.quadril, circ.hip),
    bracoRelaxadoDireito: pick(dados.bracoRelaxadoDireito, circ.rightArmRelaxed),
    bracoRelaxadoEsquerdo: pick(dados.bracoRelaxadoEsquerdo, circ.leftArmRelaxed),
    bracoContraidoDireito: pick(dados.bracoContraidoDireito, circ.rightArmFlexed),
    bracoContraidoEsquerdo: pick(dados.bracoContraidoEsquerdo, circ.leftArmFlexed),
    antebracoDireito: pick(dados.antebracoDireito, circ.rightForearm),
    antebracoEsquerdo: pick(dados.antebracoEsquerdo, circ.leftForearm),
    punhoDireito: pick(dados.punhoDireito, circ.rightWrist),
    punhoEsquerdo: pick(dados.punhoEsquerdo, circ.leftWrist),
    coxaDireita: pick(dados.coxaDireita, circ.rightThigh),
    coxaEsquerda: pick(dados.coxaEsquerda, circ.leftThigh),
    coxaProximalDireita: pick(dados.coxaProximalDireita, circ.rightThighProximal),
    coxaProximalEsquerda: pick(dados.coxaProximalEsquerda, circ.leftThighProximal),
    panturrilhaDireita: pick(dados.panturrilhaDireita, circ.rightCalf),
    panturrilhaEsquerda: pick(dados.panturrilhaEsquerda, circ.leftCalf),
    tricipital: pick(dados.tricipital, skin.triceps),
    bicipital: pick(dados.bicipital, skin.biceps),
    subescapular: pick(dados.subescapular, skin.subscapular),
    suprailica: pick(dados.suprailica, skin.suprailiac),
    abdominal: pick(dados.abdominal, skin.abdominal),
    coxa: pick(dados.coxa, skin.thigh),
    peitoral: pick(dados.peitoral, skin.chest),
    axilarMedia: pick(dados.axilarMedia, skin.axilarMedia),
    percentualGordura: pick(dados.percentualGordura, dados.bodyFatPct),
    massaGordaKg: pick(dados.massaGordaKg, dados.fatMassKg),
    massaMagraKg: pick(dados.massaMagraKg, dados.leanMassKg),
    tmbKcal: pick(dados.tmbKcal, dados.basalMetabolicRate),
    percentualMassaMagra: pick(dados.percentualMassaMagra, dados.leanMassPct),
    rcq: pick(dados.rcq, dados.waistHipRatio),
    somaDobras: pick(dados.somaDobras, dados.skinfoldSum),
    densidadeCorporal: pick(dados.densidadeCorporal, dados.bodyDensity),
    cmbDireito: pick(dados.cmbDireito, dados.cmbRight),
    cmbEsquerdo: pick(dados.cmbEsquerdo, dados.cmbLeft),
    mediaCmb: pick(dados.mediaCmb, dados.cmbAvg),
    ambDireito: pick(dados.ambDireito, dados.ambRight),
    ambEsquerdo: pick(dados.ambEsquerdo, dados.ambLeft),
    mediaAmb: pick(dados.mediaAmb, dados.ambAvg),
    agbDireito: pick(dados.agbDireito, dados.agbRight),
    agbEsquerdo: pick(dados.agbEsquerdo, dados.agbLeft),
    mediaAgb: pick(dados.mediaAgb, dados.agbAvg),
    observacoes: pick(dados.observacoes, dados.notes),
  };
}

export type SerializedAssessment = ReturnType<typeof serializeAssessment>;

/** Campos da composição corporal calculados automaticamente (ver utils/composicao). */
const CAMPOS_CALCULADOS = [
  "percentualGordura", "percentualMassaMagra", "massaGordaKg", "massaMagraKg",
  "somaDobras", "rcq", "densidadeCorporal",
  "cmbDireito", "cmbEsquerdo", "mediaCmb",
  "ambDireito", "ambEsquerdo", "mediaAmb",
  "agbDireito", "agbEsquerdo", "mediaAgb",
  "tmbKcal",
] as const;
type CampoCalculado = (typeof CAMPOS_CALCULADOS)[number];

const CHAVE_CALCULADO = {
  percentualGordura: "percentualGordura",
  percentualMassaMagra: "percentualMassaMagra",
  massaGordaKg: "massaGordaKg",
  massaMagraKg: "massaMagraKg",
  somaDobras: "somaDobras",
  rcq: "rcq",
  densidadeCorporal: "densidadeCorporal",
  cmbDireito: "cmbDireito",
  cmbEsquerdo: "cmbEsquerdo",
  mediaCmb: "mediaCmb",
  ambDireito: "ambDireito",
  ambEsquerdo: "ambEsquerdo",
  mediaAmb: "mediaAmb",
  agbDireito: "agbDireito",
  agbEsquerdo: "agbEsquerdo",
  mediaAgb: "mediaAgb",
  tmbKcal: "tmbKcal",
} as const;

/** Circunferência do braço de cada lado: relaxado > contraído. */
function resolverBraco(d: PrismaAssessmentData, lado: "Direito" | "Esquerdo"): number | null {
  const relaxado = lado === "Direito" ? d.bracoRelaxadoDireito : d.bracoRelaxadoEsquerdo;
  const contraido = lado === "Direito" ? d.bracoContraidoDireito : d.bracoContraidoEsquerdo;
  for (const v of [relaxado, contraido]) {
    if (typeof v === "number" && v > 0) return v;
  }
  return null;
}

function entradasParaCalculo(
  d: PrismaAssessmentData,
  idade: number,
  sexo: unknown,
): EntradasComposicao {
  return {
    pesoKg: d.pesoKg ?? null,
    alturaCm: d.alturaCm ?? null,
    idade,
    sexo,
    cintura: d.cintura ?? null,
    quadril: d.quadril ?? null,
    bracoDireito: resolverBraco(d, "Direito"),
    bracoEsquerdo: resolverBraco(d, "Esquerdo"),
    dobras: {
      tricipital: d.tricipital ?? null,
      bicipital: d.bicipital ?? null,
      subescapular: d.subescapular ?? null,
      suprailica: d.suprailica ?? null,
      abdominal: d.abdominal ?? null,
      coxa: d.coxa ?? null,
      peitoral: d.peitoral ?? null,
      axilarMedia: d.axilarMedia ?? null,
    },
    percentualGorduraManual: d.percentualGordura ?? null,
  };
}

/**
 * Aplica os valores calculados sobre os dados da avaliação. Quando o cálculo
 * não é possível (faltam dados), o valor manual informado **nesta
 * requisição** é mantido (compatibilidade com clientes antigos); caso
 * contrário o campo fica null, para não manter um valor calculado obsoleto
 * (ex.: apagar uma dobra não pode deixar um % de gordura antigo no lugar).
 */
function aplicarCalculo(
  base: PrismaAssessmentData,
  calculado: ComposicaoCalculada,
  explicitos: Set<string>,
): PrismaAssessmentData {
  const resultado: PrismaAssessmentData = { ...base };
  for (const campo of CAMPOS_CALCULADOS) {
    const valorCalculado = calculado[CHAVE_CALCULADO[campo]];
    if (valorCalculado !== null && valorCalculado !== undefined) {
      (resultado as Record<string, number | null | undefined>)[campo] = valorCalculado;
    } else if (explicitos.has(campo)) {
      // Sem cálculo possível: mantém o manual desta requisição, se houver.
      (resultado as Record<string, number | null | undefined>)[campo] = base[campo] ?? null;
    } else {
      (resultado as Record<string, number | null | undefined>)[campo] = null;
    }
  }
  return resultado;
}

/** Chaves com valor definido (inclusive null) no corpo normalizado. */
function chavesExplicitas(d: PrismaAssessmentData): Set<string> {
  return new Set(
    Object.entries(d)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k),
  );
}

/** Mescla os dados da requisição (PUT parcial) sobre a avaliação existente. */
function mesclarComExistente(
  existente: PrismaAssessment,
  normalizado: PrismaAssessmentData,
): PrismaAssessmentData {
  const mesclado: Record<string, unknown> = {};
  const chaves = new Set<string>([...Object.keys(existente), ...Object.keys(normalizado)]);
  for (const chave of chaves) {
    const novo = (normalizado as Record<string, unknown>)[chave];
    mesclado[chave] = novo !== undefined ? novo : (existente as unknown as Record<string, unknown>)[chave];
  }
  return mesclado as PrismaAssessmentData;
}

/**
 * Formato devolvido pela API: campos do frontend (peso, IMC, circunferências
 * e dobras aninhadas, composição) + os campos planos em português para
 * compatibilidade. Gordura visceral nunca é incluída, mesmo que exista no banco.
 */
export function serializeAssessment(
  a: PrismaAssessment & { student?: { nomeCompleto?: string; sexo?: string } | null; studentName?: string | null },
  sexo?: unknown,
) {
  const { gorduraVisceral: _gorduraVisceral, ...rest } = a as PrismaAssessment & Record<string, unknown>;
  void _gorduraVisceral;
  const { student, ...semStudent } = rest as Record<string, unknown>;
  void student;
  /**
   * Recalcula a composição corporal a partir dos dados brutos da avaliação
   * (dobras, circunferências, peso, idade e sexo). Assim, avaliações
   * antigas — salvas quando a composição ainda era manual — passam a
   * exibir os valores calculados, sem precisar de migração de dados.
   * Quando o cálculo não é possível, o valor armazenado é mantido.
   */
  const sexoEfetivo = sexo ?? (a.student as { sexo?: string } | null)?.sexo ?? null;
  const entradas = entradasParaCalculo(
    {
      pesoKg: a.pesoKg, alturaCm: a.alturaCm, cintura: a.cintura, quadril: a.quadril,
      bracoRelaxadoDireito: a.bracoRelaxadoDireito, bracoRelaxadoEsquerdo: a.bracoRelaxadoEsquerdo,
      bracoContraidoDireito: a.bracoContraidoDireito, bracoContraidoEsquerdo: a.bracoContraidoEsquerdo,
      tricipital: a.tricipital, bicipital: a.bicipital, subescapular: a.subescapular,
      suprailica: a.suprailica, abdominal: a.abdominal, coxa: a.coxa,
      peitoral: a.peitoral, axilarMedia: a.axilarMedia,
      percentualGordura: a.percentualGordura,
    },
    a.idade,
    sexoEfetivo,
  );
  const derivados = calcularComposicao(entradas);
  const valor = <K extends CampoCalculado>(campo: K, armazenado: number | null): number | null =>
    derivados[CHAVE_CALCULADO[campo]] ?? armazenado;
  /** Origem de cada indicador: "automático" (calculado) ou "manual" (legado). */
  const fontesCalculo: Record<string, "automático" | "manual" | null> = {};
  for (const campo of CAMPOS_CALCULADOS) {
    const calculado = derivados[CHAVE_CALCULADO[campo]];
    const armazenado = (a as unknown as Record<string, number | null>)[campo];
    fontesCalculo[campo] =
      calculado !== null && calculado !== undefined
        ? campo === "percentualGordura" && derivados.gorduraFonte === "bioimpedancia"
          ? "manual"
          : "automático"
        : armazenado !== null && armazenado !== undefined
          ? "manual"
          : null;
  }
  return {
    ...semStudent,
    id: a.id,
    studentId: a.studentId,
    studentName: a.studentName ?? a.student?.nomeCompleto ?? undefined,
    date: a.data instanceof Date ? a.data.toISOString() : String(a.data),
    data: a.data instanceof Date ? a.data.toISOString() : String(a.data),
    weight: a.pesoKg,
    height: a.alturaCm,
    bmi: a.imc,
    bmiClassification: a.classificacaoImc,
    age: a.idade,
    notes: a.observacoes ?? undefined,
    // Composição corporal: valores calculados (quando possível) + origem.
    bodyFatPct: valor("percentualGordura", a.percentualGordura),
    fatMassKg: valor("massaGordaKg", a.massaGordaKg),
    leanMassKg: valor("massaMagraKg", a.massaMagraKg),
    basalMetabolicRate: valor("tmbKcal", a.tmbKcal),
    bodyDensity: valor("densidadeCorporal", a.densidadeCorporal),
    densidadeFonte: derivados.densidadeFonte,
    leanMassPct: valor("percentualMassaMagra", a.percentualMassaMagra),
    waistHipRatio: valor("rcq", a.rcq),
    skinfoldSum: valor("somaDobras", a.somaDobras),
    cmbRight: valor("cmbDireito", a.cmbDireito),
    cmbLeft: valor("cmbEsquerdo", a.cmbEsquerdo),
    cmbAvg: valor("mediaCmb", a.mediaCmb),
    ambRight: valor("ambDireito", a.ambDireito),
    ambLeft: valor("ambEsquerdo", a.ambEsquerdo),
    ambAvg: valor("mediaAmb", a.mediaAmb),
    agbRight: valor("agbDireito", a.agbDireito),
    agbLeft: valor("agbEsquerdo", a.agbEsquerdo),
    agbAvg: valor("mediaAgb", a.mediaAgb),
    // Campos planos em português, com os mesmos valores calculados.
    percentualGordura: valor("percentualGordura", a.percentualGordura),
    massaGordaKg: valor("massaGordaKg", a.massaGordaKg),
    massaMagraKg: valor("massaMagraKg", a.massaMagraKg),
    tmbKcal: valor("tmbKcal", a.tmbKcal),
    percentualMassaMagra: valor("percentualMassaMagra", a.percentualMassaMagra),
    rcq: valor("rcq", a.rcq),
    somaDobras: valor("somaDobras", a.somaDobras),
    densidadeCorporal: valor("densidadeCorporal", a.densidadeCorporal),
    cmbDireito: valor("cmbDireito", a.cmbDireito),
    cmbEsquerdo: valor("cmbEsquerdo", a.cmbEsquerdo),
    mediaCmb: valor("mediaCmb", a.mediaCmb),
    ambDireito: valor("ambDireito", a.ambDireito),
    ambEsquerdo: valor("ambEsquerdo", a.ambEsquerdo),
    mediaAmb: valor("mediaAmb", a.mediaAmb),
    agbDireito: valor("agbDireito", a.agbDireito),
    agbEsquerdo: valor("agbEsquerdo", a.agbEsquerdo),
    mediaAgb: valor("mediaAgb", a.mediaAgb),
    gorduraFonte: derivados.gorduraFonte,
    fontesCalculo,
    circumferences: {
      neck: a.pescoco, shoulder: a.ombros, chest: a.torax, waist: a.cintura,
      abdomen: a.abdomen, hip: a.quadril,
      rightArmRelaxed: a.bracoRelaxadoDireito, leftArmRelaxed: a.bracoRelaxadoEsquerdo,
      rightArmFlexed: a.bracoContraidoDireito, leftArmFlexed: a.bracoContraidoEsquerdo,
      rightForearm: a.antebracoDireito, leftForearm: a.antebracoEsquerdo,
      rightWrist: a.punhoDireito, leftWrist: a.punhoEsquerdo,
      rightThigh: a.coxaDireita, leftThigh: a.coxaEsquerda,
      rightThighProximal: a.coxaProximalDireita, leftThighProximal: a.coxaProximalEsquerda,
      rightCalf: a.panturrilhaDireita, leftCalf: a.panturrilhaEsquerda,
    },
    skinfolds: {
      triceps: a.tricipital, biceps: a.bicipital, subscapular: a.subescapular,
      suprailiac: a.suprailica, abdominal: a.abdominal, thigh: a.coxa,
      chest: a.peitoral, axilarMedia: a.axilarMedia,
    },
  };
}

/** Indicadores da comparação — chave no formato serializado, rótulo e unidade. */
const INDICADORES: { chave: string; rotulo: string; unidade: string }[] = [
  { chave: "weight", rotulo: "Peso (kg)", unidade: "kg" },
  { chave: "bmi", rotulo: "IMC", unidade: "" },
  { chave: "circumferences.neck", rotulo: "Pescoço (cm)", unidade: "cm" },
  { chave: "circumferences.shoulder", rotulo: "Ombros (cm)", unidade: "cm" },
  { chave: "circumferences.chest", rotulo: "Tórax (cm)", unidade: "cm" },
  { chave: "circumferences.waist", rotulo: "Cintura (cm)", unidade: "cm" },
  { chave: "circumferences.abdomen", rotulo: "Abdômen (cm)", unidade: "cm" },
  { chave: "circumferences.hip", rotulo: "Quadril (cm)", unidade: "cm" },
  { chave: "circumferences.rightArmRelaxed", rotulo: "Braço relaxado direito (cm)", unidade: "cm" },
  { chave: "circumferences.leftArmRelaxed", rotulo: "Braço relaxado esquerdo (cm)", unidade: "cm" },
  { chave: "circumferences.rightArmFlexed", rotulo: "Braço contraído direito (cm)", unidade: "cm" },
  { chave: "circumferences.leftArmFlexed", rotulo: "Braço contraído esquerdo (cm)", unidade: "cm" },
  { chave: "circumferences.rightForearm", rotulo: "Antebraço direito (cm)", unidade: "cm" },
  { chave: "circumferences.leftForearm", rotulo: "Antebraço esquerdo (cm)", unidade: "cm" },
  { chave: "circumferences.rightWrist", rotulo: "Punho direito (cm)", unidade: "cm" },
  { chave: "circumferences.leftWrist", rotulo: "Punho esquerdo (cm)", unidade: "cm" },
  { chave: "circumferences.rightThigh", rotulo: "Coxa direita (cm)", unidade: "cm" },
  { chave: "circumferences.leftThigh", rotulo: "Coxa esquerda (cm)", unidade: "cm" },
  { chave: "circumferences.rightThighProximal", rotulo: "Coxa proximal direita (cm)", unidade: "cm" },
  { chave: "circumferences.leftThighProximal", rotulo: "Coxa proximal esquerda (cm)", unidade: "cm" },
  { chave: "circumferences.rightCalf", rotulo: "Panturrilha direita (cm)", unidade: "cm" },
  { chave: "circumferences.leftCalf", rotulo: "Panturrilha esquerda (cm)", unidade: "cm" },
  { chave: "skinfolds.triceps", rotulo: "Dobra tricipital (mm)", unidade: "mm" },
  { chave: "skinfolds.biceps", rotulo: "Dobra bicipital (mm)", unidade: "mm" },
  { chave: "skinfolds.subscapular", rotulo: "Dobra subescapular (mm)", unidade: "mm" },
  { chave: "skinfolds.suprailiac", rotulo: "Dobra suprailíaca (mm)", unidade: "mm" },
  { chave: "skinfolds.abdominal", rotulo: "Dobra abdominal (mm)", unidade: "mm" },
  { chave: "skinfolds.thigh", rotulo: "Dobra da coxa (mm)", unidade: "mm" },
  { chave: "skinfolds.chest", rotulo: "Dobra peitoral (mm)", unidade: "mm" },
  { chave: "skinfolds.axilarMedia", rotulo: "Dobra axilar média (mm)", unidade: "mm" },
  { chave: "bodyFatPct", rotulo: "Gordura corporal (%)", unidade: "%" },
  { chave: "fatMassKg", rotulo: "Massa gorda (kg)", unidade: "kg" },
  { chave: "leanMassKg", rotulo: "Massa magra (kg)", unidade: "kg" },
  { chave: "bodyDensity", rotulo: "Densidade corporal (g/cm³)", unidade: "g/cm³" },
  { chave: "leanMassPct", rotulo: "Percentual de massa magra (%)", unidade: "%" },
  { chave: "waistHipRatio", rotulo: "RCQ", unidade: "" },
  { chave: "skinfoldSum", rotulo: "Soma das dobras (mm)", unidade: "mm" },
  { chave: "cmbRight", rotulo: "CMB direito (cm)", unidade: "cm" },
  { chave: "cmbLeft", rotulo: "CMB esquerdo (cm)", unidade: "cm" },
  { chave: "cmbAvg", rotulo: "Média dos CMB (cm)", unidade: "cm" },
  { chave: "ambRight", rotulo: "AMB direito (cm²)", unidade: "cm²" },
  { chave: "ambLeft", rotulo: "AMB esquerdo (cm²)", unidade: "cm²" },
  { chave: "ambAvg", rotulo: "Média dos AMB (cm²)", unidade: "cm²" },
  { chave: "agbRight", rotulo: "AGB direito (cm²)", unidade: "cm²" },
  { chave: "agbLeft", rotulo: "AGB esquerdo (cm²)", unidade: "cm²" },
  { chave: "agbAvg", rotulo: "Média dos AGB (cm²)", unidade: "cm²" },
  { chave: "basalMetabolicRate", rotulo: "TMB (kcal)", unidade: "kcal" },
];

function getNested(obj: Record<string, unknown>, path: string): number | null {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur === null || typeof cur !== "object") return null;
    cur = (cur as Record<string, unknown>)[p];
  }
  return typeof cur === "number" ? cur : null;
}

function diff(a: number | null | undefined, b: number | null | undefined): { de: number | null; para: number | null; absoluta: number | null; percentual: number | null } {
  const de = typeof a === "number" ? a : null;
  const para = typeof b === "number" ? b : null;
  if (de === null || para === null) return { de, para, absoluta: null, percentual: null };
  // Diferença absoluta com 4 casas: a densidade corporal varia na 4ª casa
  // (ex.: 1,0654 → 1,0532 = −0,0122) e com 2 casas a diferença sumiria.
  // Os demais indicadores têm no máximo 2 casas, então nada muda para eles.
  const absoluta = Number((para - de).toFixed(4));
  const percentual = de === 0 ? null : Number((((para - de) / de) * 100).toFixed(2));
  return { de, para, absoluta, percentual };
}

assessmentsRouter.use(authenticate);

/** Comparação entre duas avaliações do mesmo aluno. */
assessmentsRouter.get("/compare", validateQuery(compareQuerySchema), async (req, res, next) => {
  try {
    const { studentId, a, b } = req.query as unknown as z.infer<typeof compareQuerySchema>;
    assertOwnStudent(req, studentId);
    const [primeira, segunda] = await Promise.all([
      prisma.assessment.findFirst({ where: { id: a, studentId } }),
      prisma.assessment.findFirst({ where: { id: b, studentId } }),
    ]);
    if (!primeira || !segunda) throw new AppError("Uma das avaliações não foi encontrada para este aluno.", 404);
    const student = await prisma.student.findUnique({ where: { id: studentId }, select: { sexo: true } });
    const first = serializeAssessment(primeira, student?.sexo ?? null);
    const second = serializeAssessment(segunda, student?.sexo ?? null);
    const diferencas = INDICADORES.map(({ chave, rotulo, unidade }) => ({
      indicador: chave,
      rotulo,
      unidade,
      ...diff(getNested(first as unknown as Record<string, unknown>, chave), getNested(second as unknown as Record<string, unknown>, chave)),
    }));
    res.json({
      studentId,
      first,
      second,
      a: first,
      b: second,
      diferencas,
      diff: {
        weight: diff(first.weight, second.weight).absoluta,
        bmi: diff(first.bmi, second.bmi).absoluta,
        bodyFatPct: diff(first.bodyFatPct, second.bodyFatPct).absoluta,
        bodyDensity: diff(first.bodyDensity, second.bodyDensity).absoluta,
        fatMassKg: diff(first.fatMassKg, second.fatMassKg).absoluta,
        waist: diff(first.circumferences.waist, second.circumferences.waist).absoluta,
      },
    });
  } catch (err) {
    next(err);
  }
});

/** Lista avaliações; aluno só vê as próprias (studentId é forçado para o dele). */
assessmentsRouter.get("/", async (req, res, next) => {
  try {
    const studentIdParam = typeof req.query.studentId === "string" ? req.query.studentId : undefined;
    if (req.user!.role === "ALUNO") {
      const studentId = req.user!.studentId!;
      const [list, student] = await Promise.all([
        prisma.assessment.findMany({ where: { studentId }, orderBy: { data: "desc" } }),
        prisma.student.findUnique({ where: { id: studentId }, select: { sexo: true } }),
      ]);
      res.json(list.map((a) => serializeAssessment(a, student?.sexo ?? null)));
      return;
    }
    if (!studentIdParam) throw new AppError("Informe o aluno (studentId).", 400);
    const [list, student] = await Promise.all([
      prisma.assessment.findMany({ where: { studentId: studentIdParam }, orderBy: { data: "desc" } }),
      prisma.student.findUnique({ where: { id: studentIdParam }, select: { sexo: true } }),
    ]);
    res.json(list.map((a) => serializeAssessment(a, student?.sexo ?? null)));
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.get("/:id", validateParams(idParam), async (req, res, next) => {
  try {
    const assessment = await prisma.assessment.findUnique({ where: { id: req.params.id } });
    if (!assessment) throw new AppError("Avaliação não encontrada.", 404);
    assertOwnStudent(req, assessment.studentId);
    const student = await prisma.student.findUnique({ where: { id: assessment.studentId }, select: { sexo: true } });
    res.json(serializeAssessment(assessment, student?.sexo ?? null));
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.post("/", requireNutritionist, validateBody(createAssessmentSchema), async (req, res, next) => {
  try {
    const dados = req.body as z.infer<typeof createAssessmentSchema>;
    const student = await prisma.student.findUnique({ where: { id: dados.studentId } });
    if (!student) throw new AppError("Aluno não encontrado.", 404);
    const normalizado = normalizeAssessmentInput(dados);
    const pesoKg = normalizado.pesoKg;
    const alturaCm = normalizado.alturaCm;
    if (pesoKg === undefined || pesoKg === null) throw new AppError("Informe um peso válido.", 400);
    if (alturaCm === undefined || alturaCm === null) throw new AppError("Informe uma altura válida.", 400);
    const data = dados.data ?? dados.date ?? new Date();
    const imc = calcularImc(pesoKg, alturaCm);
    const idade = calcularIdade(student.dataNascimento, data);
    // Composição corporal calculada no servidor a partir dos dados brutos.
    const calculado = calcularComposicao(entradasParaCalculo(normalizado, idade, student.sexo));
    const dadosSalvar = aplicarCalculo(normalizado, calculado, chavesExplicitas(normalizado));
    const assessment = await prisma.assessment.create({
      data: {
        ...dadosSalvar,
        studentId: dados.studentId,
        data,
        pesoKg,
        alturaCm,
        idade,
        imc,
        classificacaoImc: classificarImc(imc),
      },
    });
    res.status(201).json(serializeAssessment(assessment, student.sexo));
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.put("/:id", requireNutritionist, validateParams(idParam), validateBody(updateAssessmentSchema), async (req, res, next) => {
  try {
    const existente = await prisma.assessment.findUnique({ where: { id: req.params.id } });
    if (!existente) throw new AppError("Avaliação não encontrada.", 404);
    const dados = req.body as z.infer<typeof updateAssessmentSchema>;
    const normalizado = normalizeAssessmentInput(dados);
    const pesoKg = normalizado.pesoKg ?? existente.pesoKg;
    const alturaCm = normalizado.alturaCm ?? existente.alturaCm;
    const data = dados.data ?? dados.date ?? existente.data;
    const imc = calcularImc(pesoKg, alturaCm);
    const student = await prisma.student.findUnique({ where: { id: existente.studentId } });
    const idade = student ? calcularIdade(student.dataNascimento, data) : existente.idade;
    // Recalcula a composição a partir dos dados resultantes da edição
    // (valores enviados + valores já salvos); campos sem dados suficientes
    // são limpos, para não manter um cálculo obsoleto.
    const mesclado = mesclarComExistente(existente, normalizado);
    const calculado = calcularComposicao(entradasParaCalculo(mesclado, idade, student?.sexo ?? null));
    const dadosSalvar = aplicarCalculo(mesclado, calculado, chavesExplicitas(normalizado));
    const updated = await prisma.assessment.update({
      where: { id: req.params.id },
      data: {
        ...dadosSalvar,
        data,
        pesoKg,
        alturaCm,
        idade,
        imc,
        classificacaoImc: classificarImc(imc),
      },
    });
    res.json(serializeAssessment(updated, student?.sexo ?? null));
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.delete("/:id", requireNutritionist, validateParams(idParam), async (req, res, next) => {
  try {
    const existente = await prisma.assessment.findUnique({ where: { id: req.params.id } });
    if (!existente) throw new AppError("Avaliação não encontrada.", 404);
    await prisma.assessment.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
