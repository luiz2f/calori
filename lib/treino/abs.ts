import type { ExerciseEntry, Routine } from './types'

/**
 * Abdômen do dia: no fim do treino escolhe-se um grupo (ou nenhum). Um grupo é
 * uma rotina cujo id começa com "abs-", editada pelo mesmo editor.
 */
export const ABS_PREFIX = 'abs-'

export const isAbsGroup = (r: Routine) => r.id.startsWith(ABS_PREFIX)
export const planRoutines = (all: Routine[]) => all.filter(r => !isAbsGroup(r))

/**
 * Enquanto não há grupo salvo: ponto de partida provisório, copiado do que já
 * está no abdômen de cada rotina (nada é inventado).
 */
function suggestions(all: Routine[]): Routine[] {
  const seen = new Set<string>()
  return planRoutines(all).flatMap(r => {
    const exercises = r.exercises
      .filter(e => e.muscle === 'Abdômen')
      .map(e => ({ ...e, superset: null }))
    const key = exercises
      .map(e => e.name)
      .sort()
      .join('|')
    if (!key || seen.has(key)) return []
    seen.add(key)
    return [
      {
        id: `${ABS_PREFIX}ficha-${r.id}`.slice(0, 64),
        name: `Abs do ${r.name}`,
        position: seen.size - 1,
        exercises
      }
    ]
  })
}

export function absGroups(all: Routine[]) {
  const saved = all.filter(isAbsGroup)
  return saved.length
    ? { groups: saved, provisional: false }
    : { groups: suggestions(all), provisional: true }
}

/** Exercícios do grupo que ainda não estão no treino fora do abdômen do dia. */
export function absMissing(list: ExerciseEntry[], group: Routine) {
  const fixed = new Set(list.filter(e => !e.abs).map(e => e.name))
  return group.exercises.filter(e => !fixed.has(e.name))
}

/**
 * Troca o abdômen do treino. O que já tem série marcada fica; o resto do
 * grupo anterior sai.
 */
export function chooseAbs(
  list: ExerciseEntry[],
  group: Routine | null,
  uid: () => string
): ExerciseEntry[] {
  const keep = list.filter(e => !e.abs || e.sets.some(s => s.done))
  if (!group) return keep
  const have = new Set(keep.map(e => e.name))
  const base = Math.max(0, ...keep.map(e => e.superset ?? 0))
  const added = group.exercises
    .filter(e => !have.has(e.name))
    .map(e => ({
      ...e,
      uid: uid(),
      abs: group.id,
      superset: e.superset == null ? null : base + e.superset,
      sets: e.sets.map(s => ({ ...s, done: false, rpe: null }))
    }))
  return [...keep, ...added]
}
