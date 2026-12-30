import { MAX_KG, MIN_KG, round2 } from '@/lib/peso/rules'
import type {
  CustomExercise,
  ExerciseEntry,
  Kind,
  Op,
  Routine,
  SetEntry,
  WeightEntry,
  Workout
} from './types'

/** Validação do que chega do cliente: só campos conhecidos vão para o banco. */

export class Invalid extends Error {}

type Obj = Record<string, unknown>

function obj(v: unknown, what: string): Obj {
  if (!v || typeof v !== 'object' || Array.isArray(v)) {
    throw new Invalid(what)
  }
  return v as Obj
}

function str(v: unknown, what: string, max = 200, allowEmpty = false): string {
  if (typeof v !== 'string') throw new Invalid(what)
  if (!allowEmpty && !v.trim()) throw new Invalid(what)
  return v.slice(0, max)
}

function num(v: unknown, max = 100000): number | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > max) {
    throw new Invalid('number')
  }
  return v
}

function list(v: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(v) || v.length > max) throw new Invalid(what)
  return v
}

const id = (v: unknown) => {
  const s = str(v, 'id', 64)
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new Invalid('id')
  return s
}

const KINDS: Kind[] = ['weight', 'reps', 'time']
const SET_TYPES = ['normal', 'warmup', 'drop', 'failure']

const kind = (v: unknown): Kind => {
  if (!KINDS.includes(v as Kind)) throw new Invalid('kind')
  return v as Kind
}

function set(v: unknown): SetEntry {
  const o = obj(v, 'set')
  if (!SET_TYPES.includes(o.type as string)) throw new Invalid('set.type')
  const out: SetEntry = {
    type: o.type as SetEntry['type'],
    kg: num(o.kg),
    reps: num(o.reps)
  }
  for (const k of ['secs', 'rpe', 'repMin', 'repMax'] as const) {
    const n = num(o[k])
    if (n !== null) out[k] = n
  }
  if (o.done === true) out.done = true
  return out
}

function exercise(v: unknown): ExerciseEntry {
  const o = obj(v, 'exercise')
  const out: ExerciseEntry = {
    uid: id(o.uid),
    name: str(o.name, 'exercise.name'),
    muscle: str(o.muscle, 'exercise.muscle', 40, true),
    kind: kind(o.kind),
    note: str(o.note, 'exercise.note', 2000, true),
    rest: num(o.rest, 3600) ?? 0,
    superset: num(o.superset, 100),
    sets: list(o.sets, 'sets', 60).map(set)
  }
  if (o.sessionNote) {
    out.sessionNote = str(o.sessionNote, 'sessionNote', 2000, true)
  }
  if (o.abs) out.abs = id(o.abs)
  return out
}

const exercises = (v: unknown) => list(v, 'exercises', 60).map(exercise)

function date(v: unknown): string {
  const d = new Date(str(v, 'date', 40))
  if (Number.isNaN(d.getTime())) throw new Invalid('date')
  return d.toISOString()
}

function workout(v: unknown): Workout {
  const o = obj(v, 'workout')
  return {
    id: id(o.id),
    routineId: o.routineId ? id(o.routineId) : null,
    title: str(o.title, 'title'),
    notes: str(o.notes ?? '', 'notes', 4000, true),
    startedAt: date(o.startedAt),
    endedAt: date(o.endedAt),
    exercises: exercises(o.exercises)
  }
}

function routine(v: unknown): Routine {
  const o = obj(v, 'routine')
  return {
    id: id(o.id),
    name: str(o.name, 'name'),
    position: num(o.position) ?? 0,
    exercises: exercises(o.exercises)
  }
}

function customExercise(v: unknown): CustomExercise {
  const o = obj(v, 'exercise')
  return {
    id: id(o.id),
    name: str(o.name, 'name').trim(),
    muscle: str(o.muscle, 'muscle', 40, true),
    kind: kind(o.kind)
  }
}

function weight(v: unknown): WeightEntry {
  const o = obj(v, 'weight')
  const kg = num(o.kg, MAX_KG)
  if (kg === null || kg < MIN_KG) throw new Invalid('kg')
  const at = date(o.at)
  if (Date.parse(at) > Date.now() + 10 * 60_000) throw new Invalid('at')
  return { id: id(o.id), kg: round2(kg), at, source: 'app' }
}

export function parseOp(v: unknown): Op {
  const o = obj(v, 'op')
  switch (o.op) {
    case 'putWorkout':
      return { op: 'putWorkout', data: workout(o.data) }
    case 'deleteWorkout':
      return { op: 'deleteWorkout', id: id(o.id) }
    case 'putRoutine':
      return { op: 'putRoutine', data: routine(o.data) }
    case 'deleteRoutine':
      return { op: 'deleteRoutine', id: id(o.id) }
    case 'putExercise':
      return { op: 'putExercise', data: customExercise(o.data) }
    case 'putWeight':
      return { op: 'putWeight', data: weight(o.data) }
    case 'deleteWeight':
      return { op: 'deleteWeight', id: id(o.id) }
    default:
      throw new Invalid('op')
  }
}
