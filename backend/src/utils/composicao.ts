/**
 * Cálculo automático da composição corporal.
 *
 * As fórmulas usadas são antropométricas reconhecidas, identificadas abaixo,
 * e só produzem valor quando todos os dados necessários estão presentes.
 * Quando falta algum dado, o indicador fica vazio ("aguardando dados") —
 * nenhum valor é inventado.
 *
 * Fórmulas:
 * - Soma das dobras = soma das dobras cutâneas preenchidas (mm).
 * - RCQ = cintura (cm) ÷ quadril (cm).
 * - % de gordura: Jackson & Pollock (1978) + Siri (1961).
 *   Protocolo de 7 dobras (preferido quando as 7 estão presentes):
 *     homens:   D = 1,112 − 0,00043499·S + 0,00000055·S² − 0,00028826·idade
 *     mulheres: D = 1,097 − 0,00046971·S + 0,00000056·S² − 0,00012828·idade
 *     S = peitoral + axilar média + tricipital + subescapular + abdominal
 *         + suprailíaca + coxa (mm)
 *   Protocolo de 3 dobras (quando as 7 não estão completas):
 *     homens:   D = 1,10938 − 0,0008267·S + 0,0000016·S² − 0,0002574·idade
 *     mulheres: D = 1,0994921 − 0,0009929·S + 0,0000023·S² − 0,0001392·idade
 *     S (homens)   = peitoral + abdominal + coxa (mm)
 *     S (mulheres) = tricipital + suprailíaca + coxa (mm)
 *   Siri: % gordura = (495 ÷ D) − 450.
 *   Um % de gordura manual (bioimpedância), quando informado, tem
 *   prioridade e é usado no lugar da estimativa por dobras.
 * - % de massa magra = 100 − % de gordura.
 * - Massa de gordura (kg) = peso × % de gordura ÷ 100.
 * - Massa magra (kg) = peso − massa de gordura.
 * - Densidade corporal (g/cm³, 4 casas decimais): a densidade de
 *   Jackson & Pollock (7 ou 3 dobras, com idade e sexo) — o valor
 *   intermediário já usado para o % de gordura. Sem dobras suficientes
 *   para Jackson & Pollock, é derivada do % de gordura (manual, por
 *   bioimpedância) pela equação inversa de Siri:
 *   D = 495 ÷ (% de gordura + 450). Sem os dados necessários, fica vazia.
 * - CMB (circunferência muscular do braço, cm) = CB − π × PCT ÷ 10,
 *   onde CB é a circunferência do braço relaxado (na falta dele, o
 *   contraído) em cm e PCT é a dobra tricipital em mm (Frisancho, 1981).
 * - AMB (área muscular do braço, cm²) = CMB² ÷ (4π) − correção,
 *   correção de Heymsfield: 10 cm² (homens) e 6,5 cm² (mulheres).
 *   Sem sexo informado não há correção a aplicar.
 * - AGB (área de gordura do braço, cm²) = CB² ÷ (4π) − AMB.
 * - TMB (Mifflin-St Jeor, 1990, kcal/dia):
 *     homens:   10·peso + 6,25·altura − 5·idade + 5
 *     mulheres: 10·peso + 6,25·altura − 5·idade − 161
 *     (peso em kg, altura em cm, idade em anos)
 * - Massa muscular (kg) e água corporal (%) foram REMOVIDAS da
 *   composição corporal a pedido do nutricionista: não são mais exibidas
 *   nem editáveis. Os valores antigos, se existirem no banco, são
 *   mantidos nas colunas, mas nunca devolvidos pela API.
 *
 * Limites: as equações de Jackson & Pollock foram validadas para adultos
 * (18–61 anos no protocolo original) e a estimativa por dobras é uma
 * estimativa — não substitui métodos de referência (DEXA, pesagem
 * hidrostática). Para sexo "OUTRO" não há equação de Jackson & Pollock
 * nem de Mifflin-St Jeor aplicável, e esses indicadores ficam aguardando
 * dados (o % de gordura manual, se informado, continua valendo).
 */

export type SexoCalculo = "M" | "F" | null;

/** Normaliza o sexo vindo do cadastro (enum do Prisma ou texto livre). */
export function normalizarSexo(sexo: unknown): SexoCalculo {
  if (typeof sexo !== "string") return null;
  const s = sexo.trim().toUpperCase();
  if (s === "MASCULINO" || s === "M" || s === "HOMEM" || s === "MALE") return "M";
  if (s === "FEMININO" || s === "F" || s === "MULHER" || s === "FEMALE") return "F";
  return null;
}

export interface DobrasEntrada {
  tricipital?: number | null;
  bicipital?: number | null;
  subescapular?: number | null;
  suprailica?: number | null;
  abdominal?: number | null;
  coxa?: number | null;
  peitoral?: number | null;
  axilarMedia?: number | null;
}

export interface EntradasComposicao {
  pesoKg?: number | null;
  alturaCm?: number | null;
  idade?: number | null;
  sexo?: unknown;
  cintura?: number | null;
  quadril?: number | null;
  /** Circunferência do braço por lado, já resolvida (relaxado > contraído). */
  bracoDireito?: number | null;
  bracoEsquerdo?: number | null;
  dobras?: DobrasEntrada;
  /** % de gordura manual (bioimpedância). Tem prioridade sobre a estimativa. */
  percentualGorduraManual?: number | null;
}

export type FonteGordura = "bioimpedancia" | "jackson-pollock" | null;

export interface ComposicaoCalculada {
  somaDobras: number | null;
  rcq: number | null;
  percentualGordura: number | null;
  gorduraFonte: FonteGordura;
  /** Protocolo usado na estimativa por dobras. */
  gorduraProtocolo: "7 dobras" | "3 dobras" | null;
  percentualMassaMagra: number | null;
  massaGordaKg: number | null;
  massaMagraKg: number | null;
  cmbDireito: number | null;
  cmbEsquerdo: number | null;
  mediaCmb: number | null;
  ambDireito: number | null;
  ambEsquerdo: number | null;
  mediaAmb: number | null;
  agbDireito: number | null;
  agbEsquerdo: number | null;
  mediaAgb: number | null;
  tmbKcal: number | null;
  /** Densidade corporal (g/cm³), com 4 casas decimais. */
  densidadeCorporal: number | null;
  /** De onde veio a densidade: Jackson & Pollock ou Siri inversa. */
  densidadeFonte: "jackson-pollock" | "siri-inversa" | null;
}

const arred2 = (v: number): number => Number(v.toFixed(2));
/** Densidade corporal: sempre com 4 casas decimais (ex.: 1,0645). */
const arred4 = (v: number): number => Number(v.toFixed(4));
const positivo = (v: number | null | undefined): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > 0;
const definido = (v: number | null | undefined): v is number =>
  typeof v === "number" && Number.isFinite(v);

function somarDobras(d: DobrasEntrada): { soma: number | null; preenchidas: number } {
  const valores = [d.tricipital, d.bicipital, d.subescapular, d.suprailica, d.abdominal, d.coxa, d.peitoral, d.axilarMedia]
    .filter(definido);
  if (valores.length === 0) return { soma: null, preenchidas: 0 };
  return { soma: arred2(valores.reduce((acc, v) => acc + v, 0)), preenchidas: valores.length };
}

/** Densidade corporal por Jackson & Pollock. null quando não dá para estimar. */
function densidadeJacksonPollock(
  d: DobrasEntrada,
  idade: number,
  sexo: SexoCalculo,
): { densidade: number; protocolo: "7 dobras" | "3 dobras" } | null {
  if (sexo === null) return null;
  const sete = [d.peitoral, d.axilarMedia, d.tricipital, d.subescapular, d.abdominal, d.suprailica, d.coxa];
  if (sete.every(definido)) {
    const s = sete.reduce((acc, v) => acc + (v as number), 0);
    const densidade =
      sexo === "M"
        ? 1.112 - 0.00043499 * s + 0.00000055 * s * s - 0.00028826 * idade
        : 1.097 - 0.00046971 * s + 0.00000056 * s * s - 0.00012828 * idade;
    return { densidade, protocolo: "7 dobras" };
  }
  const tres =
    sexo === "M" ? [d.peitoral, d.abdominal, d.coxa] : [d.tricipital, d.suprailica, d.coxa];
  if (tres.every(definido)) {
    const s = tres.reduce((acc, v) => acc + (v as number), 0);
    const densidade =
      sexo === "M"
        ? 1.10938 - 0.0008267 * s + 0.0000016 * s * s - 0.0002574 * idade
        : 1.0994921 - 0.0009929 * s + 0.0000023 * s * s - 0.0001392 * idade;
    return { densidade, protocolo: "3 dobras" };
  }
  return null;
}

function cmbDoLado(circBraco: number | null | undefined, tricipital: number | null | undefined): number | null {
  if (!positivo(circBraco) || !positivo(tricipital)) return null;
  return arred2(circBraco - (Math.PI * tricipital) / 10);
}

function mediaDois(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return null;
  return arred2((a + b) / 2);
}

export function calcularComposicao(e: EntradasComposicao): ComposicaoCalculada {
  const dobras = e.dobras ?? {};
  const sexo = normalizarSexo(e.sexo);
  const idade = typeof e.idade === "number" && Number.isFinite(e.idade) && e.idade > 0 ? e.idade : null;
  const peso = positivo(e.pesoKg) ? (e.pesoKg as number) : null;

  const { soma } = somarDobras(dobras);
  const rcq = positivo(e.cintura) && positivo(e.quadril) ? arred2((e.cintura as number) / (e.quadril as number)) : null;

  // Densidade de Jackson & Pollock (7 ou 3 dobras): é o valor
  // intermediário do % de gordura e também a densidade corporal.
  const jp = idade !== null ? densidadeJacksonPollock(dobras, idade, sexo) : null;

  // % de gordura: manual (bioimpedância) tem prioridade; senão Jackson & Pollock + Siri.
  let percentualGordura: number | null = null;
  let gorduraFonte: FonteGordura = null;
  let gorduraProtocolo: "7 dobras" | "3 dobras" | null = null;
  if (positivo(e.percentualGorduraManual)) {
    percentualGordura = arred2(e.percentualGorduraManual as number);
    gorduraFonte = "bioimpedancia";
  } else if (jp !== null && jp.densidade > 0) {
    percentualGordura = arred2(495 / jp.densidade - 450);
    gorduraFonte = "jackson-pollock";
    gorduraProtocolo = jp.protocolo;
  }

  // Densidade corporal: Jackson & Pollock quando há dobras suficientes;
  // sem elas, a equação inversa de Siri a partir do % de gordura
  // (manual, por bioimpedância). Sem os dados necessários, fica vazia.
  let densidadeCorporal: number | null = null;
  let densidadeFonte: "jackson-pollock" | "siri-inversa" | null = null;
  if (jp !== null && jp.densidade > 0) {
    densidadeCorporal = arred4(jp.densidade);
    densidadeFonte = "jackson-pollock";
  } else if (
    percentualGordura !== null &&
    percentualGordura > 0 &&
    percentualGordura < 100
  ) {
    densidadeCorporal = arred4(495 / (percentualGordura + 450));
    densidadeFonte = "siri-inversa";
  }

  const percentualMassaMagra =
    percentualGordura !== null ? arred2(100 - percentualGordura) : null;
  const massaGordaKg =
    peso !== null && percentualGordura !== null ? arred2((peso * percentualGordura) / 100) : null;
  const massaMagraKg =
    peso !== null && massaGordaKg !== null ? arred2(peso - massaGordaKg) : null;

  const cmbDireito = cmbDoLado(e.bracoDireito, dobras.tricipital);
  const cmbEsquerdo = cmbDoLado(e.bracoEsquerdo, dobras.tricipital);
  const mediaCmb = mediaDois(cmbDireito, cmbEsquerdo);

  const correcaoAmb = sexo === "M" ? 10 : sexo === "F" ? 6.5 : 0;
  const ambDoLado = (cmb: number | null): number | null => {
    if (cmb === null) return null;
    return arred2((cmb * cmb) / (4 * Math.PI) - correcaoAmb);
  };
  const ambDireito = ambDoLado(cmbDireito);
  const ambEsquerdo = ambDoLado(cmbEsquerdo);
  const mediaAmb = mediaDois(ambDireito, ambEsquerdo);

  const agbDoLado = (circBraco: number | null | undefined, amb: number | null): number | null => {
    if (!positivo(circBraco) || amb === null) return null;
    return arred2(((circBraco as number) * (circBraco as number)) / (4 * Math.PI) - amb);
  };
  const agbDireito = agbDoLado(e.bracoDireito, ambDireito);
  const agbEsquerdo = agbDoLado(e.bracoEsquerdo, ambEsquerdo);
  const mediaAgb = mediaDois(agbDireito, agbEsquerdo);

  const tmbKcal =
    peso !== null && positivo(e.alturaCm) && idade !== null && sexo !== null
      ? Math.round(
          10 * peso + 6.25 * (e.alturaCm as number) - 5 * idade + (sexo === "M" ? 5 : -161),
        )
      : null;

  return {
    somaDobras: soma,
    rcq,
    percentualGordura,
    gorduraFonte,
    gorduraProtocolo,
    percentualMassaMagra,
    massaGordaKg,
    massaMagraKg,
    cmbDireito,
    cmbEsquerdo,
    mediaCmb,
    ambDireito,
    ambEsquerdo,
    mediaAmb,
    agbDireito,
    agbEsquerdo,
    mediaAgb,
    tmbKcal,
    densidadeCorporal,
    densidadeFonte,
  };
}

/** O que ainda falta para cada indicador — usado no painel do formulário. */
export function faltandoPara(e: EntradasComposicao): Record<string, string[]> {
  const dobras = e.dobras ?? {};
  const sexo = normalizarSexo(e.sexo);
  const idadeOk = typeof e.idade === "number" && e.idade > 0;
  const nomesDobras: [keyof DobrasEntrada, string][] = [
    ["peitoral", "dobra peitoral"],
    ["axilarMedia", "dobra axilar média"],
    ["tricipital", "dobra tricipital"],
    ["subescapular", "dobra subescapular"],
    ["abdominal", "dobra abdominal"],
    ["suprailica", "dobra suprailíaca"],
    ["coxa", "dobra da coxa"],
  ];
  const faltamDobras = nomesDobras.filter(([k]) => !definido(dobras[k])).map(([, nome]) => nome);
  const faltam3 =
    sexo === "M"
      ? (["peitoral", "abdominal", "coxa"] as const).filter((k) => !definido(dobras[k]))
      : (["tricipital", "suprailica", "coxa"] as const).filter((k) => !definido(dobras[k]));
  const faltamGordura: string[] = [];
  if (!positivo(e.percentualGorduraManual)) {
    if (sexo === null) faltamGordura.push("sexo do aluno (masculino/feminino)");
    if (!idadeOk) faltamGordura.push("idade (data de nascimento)");
    if (faltamDobras.length > 0 && faltam3.length > 0) {
      faltamGordura.push(
        `dobras do protocolo de 7 dobras (faltam: ${faltamDobras.join(", ")}) ou de 3 dobras (faltam: ${faltam3.map((k) => nomesDobras.find(([kk]) => kk === k)?.[1] ?? k).join(", ")})`,
      );
    }
    if (faltamGordura.length === 0) faltamGordura.push("dobras cutâneas");
  }
  return {
    somaDobras:
      somarDobras(dobras).preenchidas === 0 ? ["ao menos uma dobra cutânea"] : [],
    rcq: [
      ...(positivo(e.cintura) ? [] : ["cintura"]),
      ...(positivo(e.quadril) ? [] : ["quadril"]),
    ],
    percentualGordura: faltamGordura,
    densidadeCorporal: positivo(e.percentualGorduraManual) ? [] : faltamGordura,
    percentualMassaMagra: faltamGordura,
    massaGordaKg: [
      ...(positivo(e.pesoKg) ? [] : ["peso"]),
      ...faltamGordura,
    ],
    massaMagraKg: [
      ...(positivo(e.pesoKg) ? [] : ["peso"]),
      ...faltamGordura,
    ],
    cmbDireito: [
      ...(positivo(e.bracoDireito) ? [] : ["braço direito (relaxado)"]),
      ...(positivo(dobras.tricipital) ? [] : ["dobra tricipital"]),
    ],
    cmbEsquerdo: [
      ...(positivo(e.bracoEsquerdo) ? [] : ["braço esquerdo (relaxado)"]),
      ...(positivo(dobras.tricipital) ? [] : ["dobra tricipital"]),
    ],
    ambDireito: [
      ...(positivo(e.bracoDireito) ? [] : ["braço direito (relaxado)"]),
      ...(positivo(dobras.tricipital) ? [] : ["dobra tricipital"]),
    ],
    ambEsquerdo: [
      ...(positivo(e.bracoEsquerdo) ? [] : ["braço esquerdo (relaxado)"]),
      ...(positivo(dobras.tricipital) ? [] : ["dobra tricipital"]),
    ],
    agbDireito: [
      ...(positivo(e.bracoDireito) ? [] : ["braço direito (relaxado)"]),
      ...(positivo(dobras.tricipital) ? [] : ["dobra tricipital"]),
    ],
    agbEsquerdo: [
      ...(positivo(e.bracoEsquerdo) ? [] : ["braço esquerdo (relaxado)"]),
      ...(positivo(dobras.tricipital) ? [] : ["dobra tricipital"]),
    ],
    tmbKcal: [
      ...(positivo(e.pesoKg) ? [] : ["peso"]),
      ...(positivo(e.alturaCm) ? [] : ["altura"]),
      ...(idadeOk ? [] : ["idade (data de nascimento)"]),
      ...(sexo === null ? ["sexo do aluno (masculino/feminino)"] : []),
    ],
  };
}
