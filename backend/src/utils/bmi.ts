/** IMC = peso (kg) / altura (m)². Altura informada em centímetros. */
export function calcularImc(pesoKg: number, alturaCm: number): number {
  if (pesoKg <= 0 || alturaCm <= 0) throw new Error("Peso e altura devem ser maiores que zero.");
  const alturaM = alturaCm / 100;
  return Number((pesoKg / (alturaM * alturaM)).toFixed(2));
}

export type ClassificacaoImc =
  | "Abaixo do peso"
  | "Eutrófico"
  | "Sobrepeso"
  | "Obesidade I"
  | "Obesidade II"
  | "Obesidade III";

export function classificarImc(imc: number): ClassificacaoImc {
  if (imc < 18.5) return "Abaixo do peso";
  if (imc < 25) return "Eutrófico";
  if (imc < 30) return "Sobrepeso";
  if (imc < 35) return "Obesidade I";
  if (imc < 40) return "Obesidade II";
  return "Obesidade III";
}

/** Idade completa em anos a partir da data de nascimento. */
export function calcularIdade(dataNascimento: Date, referencia: Date = new Date()): number {
  let idade = referencia.getFullYear() - dataNascimento.getFullYear();
  const mes = referencia.getMonth() - dataNascimento.getMonth();
  if (mes < 0 || (mes === 0 && referencia.getDate() < dataNascimento.getDate())) idade -= 1;
  return idade;
}
