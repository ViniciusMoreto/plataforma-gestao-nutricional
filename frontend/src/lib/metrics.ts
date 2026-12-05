// Métricas de avaliação disponíveis nos gráficos de evolução.
// Uma única lista usada pela comparação, pela evolução do aluno e pelo
// perfil do aluno, para que toda medida nova apareça nos gráficos.
import type { Assessment } from './api'

export interface MetricOption {
  key: string
  label: string
  unit: string
}

export const METRIC_OPTIONS: MetricOption[] = [
  { key: 'weight', label: 'Peso', unit: 'kg' },
  { key: 'bmi', label: 'IMC', unit: '' },
  { key: 'bodyFatPct', label: '% de gordura corporal', unit: '%' },
  { key: 'leanMassPct', label: '% de massa magra', unit: '%' },
  { key: 'waistHipRatio', label: 'RCQ', unit: '' },
  { key: 'skinfoldSum', label: 'Soma das dobras', unit: 'mm' },
  { key: 'bodyDensity', label: 'Densidade corporal', unit: 'g/cm³' },
  { key: 'leanMassKg', label: 'Massa magra', unit: 'kg' },
  { key: 'fatMassKg', label: 'Massa de gordura', unit: 'kg' },
  { key: 'circumferences.neck', label: 'Pescoço', unit: 'cm' },
  { key: 'circumferences.shoulder', label: 'Ombros', unit: 'cm' },
  { key: 'circumferences.chest', label: 'Tórax', unit: 'cm' },
  { key: 'circumferences.waist', label: 'Cintura', unit: 'cm' },
  { key: 'circumferences.abdomen', label: 'Abdômen', unit: 'cm' },
  { key: 'circumferences.hip', label: 'Quadril', unit: 'cm' },
  { key: 'circumferences.rightArmRelaxed', label: 'Braço relaxado direito', unit: 'cm' },
  { key: 'circumferences.leftArmRelaxed', label: 'Braço relaxado esquerdo', unit: 'cm' },
  { key: 'circumferences.rightArmFlexed', label: 'Braço contraído direito', unit: 'cm' },
  { key: 'circumferences.leftArmFlexed', label: 'Braço contraído esquerdo', unit: 'cm' },
  { key: 'circumferences.rightForearm', label: 'Antebraço direito', unit: 'cm' },
  { key: 'circumferences.leftForearm', label: 'Antebraço esquerdo', unit: 'cm' },
  { key: 'circumferences.rightWrist', label: 'Punho direito', unit: 'cm' },
  { key: 'circumferences.leftWrist', label: 'Punho esquerdo', unit: 'cm' },
  { key: 'circumferences.rightThigh', label: 'Coxa direita', unit: 'cm' },
  { key: 'circumferences.leftThigh', label: 'Coxa esquerda', unit: 'cm' },
  { key: 'circumferences.rightThighProximal', label: 'Coxa proximal direita', unit: 'cm' },
  { key: 'circumferences.leftThighProximal', label: 'Coxa proximal esquerda', unit: 'cm' },
  { key: 'circumferences.rightCalf', label: 'Panturrilha direita', unit: 'cm' },
  { key: 'circumferences.leftCalf', label: 'Panturrilha esquerda', unit: 'cm' },
  { key: 'skinfolds.triceps', label: 'Dobra tricipital', unit: 'mm' },
  { key: 'skinfolds.biceps', label: 'Dobra bicipital', unit: 'mm' },
  { key: 'skinfolds.subscapular', label: 'Dobra subescapular', unit: 'mm' },
  { key: 'skinfolds.suprailiac', label: 'Dobra suprailíaca', unit: 'mm' },
  { key: 'skinfolds.abdominal', label: 'Dobra abdominal', unit: 'mm' },
  { key: 'skinfolds.thigh', label: 'Dobra da coxa', unit: 'mm' },
  { key: 'skinfolds.chest', label: 'Dobra peitoral', unit: 'mm' },
  { key: 'skinfolds.axilarMedia', label: 'Dobra axilar média', unit: 'mm' },
  { key: 'cmbRight', label: 'CMB direito', unit: 'cm' },
  { key: 'cmbLeft', label: 'CMB esquerdo', unit: 'cm' },
  { key: 'cmbAvg', label: 'Média dos CMB', unit: 'cm' },
  { key: 'ambRight', label: 'AMB direito', unit: 'cm²' },
  { key: 'ambLeft', label: 'AMB esquerdo', unit: 'cm²' },
  { key: 'ambAvg', label: 'Média dos AMB', unit: 'cm²' },
  { key: 'agbRight', label: 'AGB direito', unit: 'cm²' },
  { key: 'agbLeft', label: 'AGB esquerdo', unit: 'cm²' },
  { key: 'agbAvg', label: 'Média dos AGB', unit: 'cm²' },
  { key: 'basalMetabolicRate', label: 'Taxa metabólica basal', unit: 'kcal' },
]

export function getMetric(a: Assessment, key: string): number | null {
  const parts = key.split('.')
  let cur: unknown = a as unknown as Record<string, unknown>
  for (const p of parts) {
    if (cur === null || typeof cur !== 'object') return null
    cur = (cur as Record<string, unknown>)[p]
  }
  return typeof cur === 'number' ? cur : null
}
