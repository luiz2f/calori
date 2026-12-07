import type { CustomExercise, Kind } from './types'

export type LibExercise = { name: string; muscle: string; kind: Kind }

/** "Nome" = kg+reps | "Nome*" = só reps | "Nome~" = tempo */
const GROUPS: Record<string, string> = {
  Peito:
    'Supino Reto (Barra);Supino Reto (Halter);Supino Reto (Smith);Supino Inclinado (Barra);Supino Inclinado (Halter);Supino Inclinado (Máquina);Supino Declinado (Barra);Supino Sentado (Máquina);Crucifixo Reto (Halter);Crucifixo Inclinado (Halter);Crucifixo (Máquina);Crossover na Polia;Voador (Pec Deck);Pullover (Halter);Peito na Paralela;Flexão*',
  Costas:
    'Barra Fixa*;Barra Fixa Supinada*;Barra Fixa Assistida (Máquina);Puxada Alta (Cabo);Puxada Supinada (Cabo);Puxada com Braços Estendidos (Cabo);Pullover (Máquina);Remada Curvada (Barra);Remada Curvada (Halter);Remada Pendlay (Barra);Remada Serrote (Halter);Remada Sentada com Pegada em V (Cabo);Remada Sentada com Barra (Cabo);Remada Iso-Lateral (Máquina);Remada Baixa Articulada (Máquina);Remada na Barra T',
  Ombros:
    'Desenvolvimento de Ombros (Halter);Desenvolvimento de Ombros (Máquina);Desenvolvimento (Barra);Desenvolvimento Arnold (Halter);Elevação Lateral (Halter);Elevação Lateral (Cabo);Elevação Lateral (Máquina);Elevação Frontal (Halter);Crucifixo Invertido (Máquina);Crucifixo Invertido (Cabo);Crucifixo Invertido com Apoio (Halter);Face Pull;Encolhimento (Halter)',
  Bíceps:
    'Rosca Scott (Barra);Rosca Scott (Halter);Rosca Scott (Máquina);Rosca Direta (Barra);Rosca Direta (Barra W);Rosca Direta (Halter);Rosca Direta (Cabo);Rosca Inclinada Sentado (Halter);Rosca Martelo (Halter);Rosca Martelo (Cabo);Martelo Banco Scott;Rosca Martelo Sentado;Rosca Concentrada (Halter)',
  Tríceps:
    'Tríceps na Polia;Tríceps na Polia com Corda;Tríceps na Paralela*;Extensão de Tríceps Acima da Cabeça (Cabo);Extensão de Tríceps (Halter);Francês;Tríceps Testa (Barra);Mergulho Sentado (Máquina)',
  Antebraço:
    'Rosca de Punho Sentado (Barra);Rosca de Punho Sentado (Halter);Rosca de Punho no Banco Scott;Extensão de Punho Sentado (Barra);Rosca Invertida (Barra);Rosca Invertida (Halter)',
  Quadríceps:
    'Agachamento (Barra);Agachamento Frontal;Agachamento (Smith);Agachamento Hack (Máquina);Agachamento Búlgaro (Halter);Leg Press 45º (Máquina);Leg Press Horizontal (Máquina);Cadeira Extensora (Máquina);Afundo (Halter)',
  Posterior:
    'Levantamento Terra Romeno (Barra);Levantamento Terra Romeno (Halter);Levantamento Terra com Pernas Estendidas;Mesa Flexora (Máquina);Cadeira Flexora (Máquina)',
  Glúteos:
    'Elevação Pélvica (Barra);Elevação Pélvica (Máquina);Levantamento Terra (Barra);Levantamento Terra (Halter);Cadeira Abdutora (Máquina)',
  Adutores: 'Cadeira Adutora (Máquina)',
  Panturrilha:
    'Extensão de Panturrilha (Máquina);Panturrilha em Pé (Máquina);Panturrilha em Pé Unilateral (Halter);Panturrilha Sentado (Máquina);Panturrilha no Leg Press',
  Abdômen:
    'Elevação de Joelhos na Barra Fixa;Elevação de Pernas na Barra Fixa;Abdominal Alternado com Peso no Pé;Elevação de Pernas (Deitado)*;Giro Russo;Abdominal (Máquina);Abdominal na Polia (Corda);Abdominal*;Prancha~',
  Cardio: 'Esteira~;Bicicleta~;Air Bike~;Elíptico~'
}

export const LIBRARY: LibExercise[] = Object.entries(GROUPS).flatMap(
  ([muscle, names]) =>
    names.split(';').map(raw => {
      const kind: Kind = raw.endsWith('*')
        ? 'reps'
        : raw.endsWith('~')
          ? 'time'
          : 'weight'
      return { muscle, kind, name: raw.replace(/[*~]$/, '') }
    })
)

export const MUSCLES = Object.keys(GROUPS)

export const MUSCLE_COLORS: Record<string, string> = {
  Peito: '#e5636a',
  Costas: '#4f8ef7',
  Ombros: '#f0a23c',
  Bíceps: '#9b6cf0',
  Tríceps: '#d864c4',
  Antebraço: '#8c7bd8',
  Quadríceps: '#3fb68b',
  Posterior: '#2f9e9e',
  Glúteos: '#7aa83c',
  Adutores: '#5aa66f',
  Panturrilha: '#4aa9c9',
  Abdômen: '#d4b13a',
  Cardio: '#8a8f98'
}

/** Biblioteca + exercícios criados pelo usuário (o do usuário prevalece). */
export function allExercises(custom: CustomExercise[]): LibExercise[] {
  const map = new Map<string, LibExercise>()
  for (const e of [...LIBRARY, ...custom]) map.set(e.name, e)
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt'))
}
