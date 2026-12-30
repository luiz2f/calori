import type { ExerciseEntry, Op, SetEntry, State, Workout } from './types'

export const TZ = 'America/Sao_Paulo'

export const countsForVolume = (s: SetEntry) => s.done && s.type !== 'warmup'

export function volumeOf(exercises: ExerciseEntry[]): number {
  let total = 0
  for (const ex of exercises) {
    if (ex.kind !== 'weight') continue
    for (const s of ex.sets) {
      if (countsForVolume(s)) total += (s.kg ?? 0) * (s.reps ?? 0)
    }
  }
  return Math.round(total * 10) / 10
}

export function setCountOf(exercises: ExerciseEntry[]): number {
  return exercises.reduce(
    (n, ex) => n + ex.sets.filter(countsForVolume).length,
    0
  )
}

/** 1RM estimado (Epley). Só faz sentido até ~12-15 reps. */
export function e1rm(kg: number | null, reps: number | null): number | null {
  if (!kg || !reps || reps > 15) return null
  return Math.round(kg * (1 + reps / 30) * 10) / 10
}

export function sortByDateDesc(workouts: Workout[]): Workout[] {
  return [...workouts].sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}

/** Todas as vezes que o exercício foi feito, da mais recente para a mais antiga. */
export function historyOf(workouts: Workout[], name: string) {
  const out: { workout: Workout; sets: SetEntry[] }[] = []
  for (const workout of sortByDateDesc(workouts)) {
    const sets = workout.exercises
      .filter(e => e.name === name)
      .flatMap(e => e.sets)
      .filter(s => s.done)
    if (sets.length) out.push({ workout, sets })
  }
  return out
}

/** Séries da última vez, casadas por tipo (aquecimento x trabalho) e ordem. */
export function previousSets(
  last: SetEntry[] | undefined,
  current: SetEntry[]
): (SetEntry | null)[] {
  if (!last) return current.map(() => null)
  const warm = last.filter(s => s.type === 'warmup')
  const work = last.filter(s => s.type !== 'warmup')
  let w = 0
  let k = 0
  return current.map(s =>
    s.type === 'warmup' ? (warm[w++] ?? null) : (work[k++] ?? null)
  )
}

const fmtNum = (n: number) => String(n).replace('.', ',')

export function formatSet(s: SetEntry, kind: ExerciseEntry['kind']): string {
  if (kind === 'time') return s.secs != null ? `${s.secs}s` : '-'
  if (kind === 'weight' && s.kg != null) {
    return `${fmtNum(s.kg)}kg x ${s.reps ?? '-'}`
  }
  return s.reps != null ? `x ${s.reps}` : '-'
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h) return `${h}h ${m}min`
  if (m) return `${m}min ${s % 60}s`
  return `${s}s`
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Aplica operações ainda não sincronizadas por cima do estado do servidor. */
export function applyOps(state: State, ops: Op[]): State {
  let { routines, workouts, exercises } = state
  let weights = state.weights ?? []
  const upsert = <T extends { id: string }>(list: T[], item: T) =>
    list.some(x => x.id === item.id)
      ? list.map(x => (x.id === item.id ? item : x))
      : [...list, item]
  for (const op of ops) {
    if (op.op === 'putWorkout') workouts = upsert(workouts, op.data)
    else if (op.op === 'deleteWorkout')
      workouts = workouts.filter(w => w.id !== op.id)
    else if (op.op === 'putRoutine') routines = upsert(routines, op.data)
    else if (op.op === 'deleteRoutine')
      routines = routines.filter(r => r.id !== op.id)
    else if (op.op === 'putExercise') exercises = upsert(exercises, op.data)
    else if (op.op === 'putWeight') weights = upsert(weights, op.data)
    else if (op.op === 'deleteWeight')
      weights = weights.filter(w => w.id !== op.id)
  }
  return {
    routines: [...routines].sort((a, b) => a.position - b.position),
    workouts: sortByDateDesc(workouts),
    exercises,
    weights: [...weights].sort((a, b) => b.at.localeCompare(a.at))
  }
}
