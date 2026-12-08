import { e1rm, historyOf, setCountOf, TZ, volumeOf } from './stats'
import type { ExerciseEntry, Routine, SetEntry, Workout } from './types'

/** Formato enxuto dos treinos para a Coach API (leitura por IA). */

const localDate = (iso: string) =>
  new Date(iso).toLocaleString('sv-SE', { timeZone: TZ }).slice(0, 16)

export function setText(s: SetEntry, kind: ExerciseEntry['kind']): string {
  const mark = { warmup: 'aq ', drop: 'drop ', failure: 'falha ', normal: '' }
  const main =
    kind === 'time' || (s.reps == null && s.secs != null)
      ? `${s.secs ?? '?'}s`
      : s.kg != null
        ? `${s.kg}kg x ${s.reps ?? '?'}`
        : `x ${s.reps ?? '?'}`
  return `${mark[s.type]}${main}${s.rpe ? ` @RPE${s.rpe}` : ''}`
}

export function coachWorkout(w: Workout) {
  return {
    id: w.id,
    title: w.title,
    date: localDate(w.startedAt),
    durationMin: Math.round(
      (Date.parse(w.endedAt) - Date.parse(w.startedAt)) / 60000
    ),
    volumeKg: volumeOf(w.exercises),
    workingSets: setCountOf(w.exercises),
    ...(w.notes ? { notes: w.notes } : {}),
    exercises: w.exercises.map(e => ({
      name: e.name,
      muscle: e.muscle,
      ...(e.abs ? { absOfTheDay: true } : {}),
      ...(e.sessionNote ? { note: e.sessionNote } : {}),
      sets: e.sets.map(s => setText(s, e.kind))
    }))
  }
}

export function coachRoutine(r: Routine) {
  return {
    id: r.id,
    name: r.name,
    exercises: r.exercises.map(e => {
      const s = e.sets[0]
      return {
        name: e.name,
        muscle: e.muscle,
        sets: e.sets.length,
        ...(s?.repMin != null
          ? { reps: `${s.repMin}-${s.repMax ?? s.repMin}` }
          : {}),
        restSec: e.rest,
        ...(e.superset != null ? { superset: e.superset } : {}),
        note: e.note
      }
    })
  }
}

/** Histórico por exercício, para todo nome que contenha o termo. */
export function coachExercises(
  workouts: Workout[],
  query: string,
  limit: number
) {
  const norm = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
  const words = norm(query).split(/\s+/).filter(Boolean)
  const names = [
    ...new Set(workouts.flatMap(w => w.exercises.map(e => e.name)))
  ].filter(n => words.every(w => norm(n).includes(w)))

  return names.slice(0, 8).map(name => {
    const history = historyOf(workouts, name)
    return {
      name,
      timesPerformed: history.length,
      history: history.slice(0, limit).map(h => {
        const kind = h.workout.exercises.find(e => e.name === name)!.kind
        const best = Math.max(
          0,
          ...h.sets
            .filter(s => s.type !== 'warmup')
            .map(s => e1rm(s.kg, s.reps) ?? 0)
        )
        return {
          date: localDate(h.workout.startedAt),
          workout: h.workout.title,
          sets: h.sets.map(s => setText(s, kind)),
          ...(best ? { e1rmKg: best } : {})
        }
      })
    }
  })
}
