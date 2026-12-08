import type {
  ExerciseEntry,
  Routine,
  SetEntry,
  Workout
} from './types'
import type { LibExercise } from './library'

/** Regras de montar, marcar e encerrar um treino (sem React, testável). */

export const emptySet = (): SetEntry => ({
  type: 'normal',
  kg: null,
  reps: null
})

export function newEntry(e: LibExercise, uid: string): ExerciseEntry {
  return {
    uid,
    name: e.name,
    muscle: e.muscle,
    kind: e.kind,
    note: '',
    rest: 0,
    superset: null,
    sets: [emptySet()]
  }
}

/** Treino novo a partir da rotina: campos vazios mostram o anterior em cinza. */
export function fromRoutine(r: Routine, uid: () => string): ExerciseEntry[] {
  return r.exercises.map(e => ({
    ...e,
    uid: uid(),
    sets: e.sets.map(s => ({ ...s, done: false }))
  }))
}

/**
 * O que aparece em cinza em cada série: a da última vez; se hoje há mais
 * séries do que da última vez, a carga da série de cima.
 */
export function ghostSets(
  prevs: (SetEntry | null)[],
  sets: SetEntry[]
): (SetEntry | null)[] {
  const out: (SetEntry | null)[] = []
  sets.forEach((set, i) => {
    const kg = i ? (sets[i - 1].kg ?? out[i - 1]?.kg ?? null) : null
    out.push(
      prevs[i] ??
        (kg != null ? { type: set.type, kg, reps: null } : null)
    )
  })
  return out
}

/** Ao marcar a série vazia, assume o que aparecia em cinza. */
export function completeSet(set: SetEntry, prev: SetEntry | null): SetEntry {
  return {
    ...set,
    done: true,
    kg: set.kg ?? prev?.kg ?? null,
    reps: set.reps ?? prev?.reps ?? set.repMin ?? null,
    ...(set.secs == null && prev?.secs != null ? { secs: prev.secs } : {})
  }
}

/** Acima disso o mais provável é ter esquecido de concluir. */
export const LONG_WORKOUT_SECS = 2 * 60 * 60
export const SUGGESTED_SECS = 60 * 60

/**
 * Troca o horário de início (HH:MM, hora do aparelho) mantendo o dia.
 * Num treino em andamento, um horário "no futuro" só pode ser da véspera.
 */
export function withStartTime(
  startedAt: string,
  time: string,
  now: number | null
): string {
  const [h, m] = time.split(':').map(Number)
  if (!Number.isInteger(h) || !Number.isInteger(m)) return startedAt
  const d = new Date(startedAt)
  d.setHours(h, m, 0, 0)
  if (now !== null && d.getTime() > now) d.setDate(d.getDate() - 1)
  return d.toISOString()
}

/** Fim do treino: duração fixada à mão, senão o fim salvo, senão agora. */
export function endOf(
  a: { startedAt: string; endedAt?: string | null; durationSecs?: number | null },
  now: number
): number {
  if (a.durationSecs != null) {
    return Date.parse(a.startedAt) + a.durationSecs * 1000
  }
  return a.endedAt ? Date.parse(a.endedAt) : now
}

/** Só o que foi marcado entra no treino salvo. */
export function finishedExercises(list: ExerciseEntry[]): ExerciseEntry[] {
  return list
    .map(e => ({ ...e, sets: e.sets.filter(s => s.done) }))
    .filter(e => e.sets.length)
}

/**
 * Atualiza a rotina com o que foi feito: ordem, exercícios, séries e cargas.
 * Faixa de reps e nota fixa continuam as da rotina.
 */
export function routineFromWorkout(
  routine: Routine,
  exercises: ExerciseEntry[]
): Routine {
  return {
    ...routine,
    exercises: exercises.filter(e => !e.abs).map(e => {
      const { sessionNote: _ignored, ...rest } = e
      return {
        ...rest,
        sets: e.sets.map(s => ({
          type: s.type,
          kg: s.kg,
          // com faixa definida, a meta é a faixa e não o número do dia
          reps: s.repMin != null ? null : s.reps,
          ...(s.secs != null ? { secs: s.secs } : {}),
          ...(s.repMin != null ? { repMin: s.repMin } : {}),
          ...(s.repMax != null ? { repMax: s.repMax } : {})
        }))
      }
    })
  }
}

/** Mudou exercício ou número de séries em relação à rotina? */
export function structureChanged(
  routine: Routine,
  exercises: ExerciseEntry[]
): boolean {
  const shape = (l: ExerciseEntry[]) =>
    l.map(e => `${e.name}:${e.sets.length}`).join('|')
  return shape(routine.exercises) !== shape(exercises.filter(e => !e.abs))
}

export function repeatWorkout(
  w: Workout,
  uid: () => string
): ExerciseEntry[] {
  return w.exercises.map(e => ({
    ...e,
    uid: uid(),
    sessionNote: undefined,
    sets: e.sets.map(s => ({ ...s, done: false, rpe: null }))
  }))
}
