import { typeKey } from '@/components/treino/Keypad'
import { coachExercises, coachWorkout } from '@/lib/treino/coach'
import {
  completeSet,
  endOf,
  withStartTime,
  finishedExercises,
  fromRoutine,
  ghostSets,
  routineFromWorkout
} from '@/lib/treino/session'
import { applyOps, previousSets, volumeOf } from '@/lib/treino/stats'
import type { ExerciseEntry, Routine, SetEntry, Workout } from '@/lib/treino/types'
import { Invalid, parseOp } from '@/lib/treino/validate'

const set = (p: Partial<SetEntry> = {}): SetEntry => ({
  type: 'normal',
  kg: 60,
  reps: 6,
  done: true,
  ...p
})
const ex = (sets: SetEntry[]): ExerciseEntry => ({
  uid: 'u1',
  name: 'Supino Reto (Barra)',
  muscle: 'Peito',
  kind: 'weight',
  note: '2-3 min | 4x6/8 | RIR 1-2',
  rest: 150,
  superset: null,
  sets
})
const workout: Workout = {
  id: 'w1',
  routineId: 'r1',
  title: 'UP 1',
  notes: '',
  startedAt: '2026-12-04T19:26:00.000Z',
  endedAt: '2026-12-04T20:28:00.000Z',
  exercises: [ex([set({ type: 'warmup', kg: 20 }), set(), set({ rpe: 8 })])]
}

describe('teclado', () => {
  const d = (digit: string) => ({ digit })
  it('1ª tecla substitui, depois concatena', () => {
    expect(typeKey('60', d('7'), true, true)).toBe('7')
    expect(typeKey('7', d('5'), false, true)).toBe('75')
  })
  it('vírgula só em campo decimal e uma vez', () => {
    expect(typeKey('17', d(','), false, true)).toBe('17,')
    expect(typeKey('17,', d(','), false, true)).toBe('17,')
    expect(typeKey('8', d(','), false, false)).toBe('8')
  })
  it('+ e - não ficam negativos', () => {
    expect(typeKey('17,5', 'plus', true, true)).toBe('18,5')
    expect(typeKey('', 'minus', true, true)).toBe('0')
  })
})

describe('regras do treino', () => {
  it('volume ignora aquecimento e série não marcada', () => {
    expect(volumeOf([ex([set({ type: 'warmup' }), set(), set({ done: false })])])).toBe(360)
  })
  it('anterior casa aquecimento com aquecimento', () => {
    const prev = previousSets(workout.exercises[0].sets, [set(), set({ type: 'warmup' })])
    expect(prev.map(s => s?.kg)).toEqual([60, 20])
  })
  it('série vazia marcada assume o cinza; extra herda a carga de cima', () => {
    const empty = set({ kg: null, reps: null, done: false, repMin: 6 })
    const ghosts = ghostSets([set(), null], [empty, empty])
    expect(ghosts[1]?.kg).toBe(60)
    expect(completeSet(empty, ghosts[1])).toMatchObject({ kg: 60, reps: 6, done: true })
  })
  it('salva só o que foi marcado', () => {
    expect(finishedExercises([ex([set({ done: false })])])).toEqual([])
  })
  it('atualizar rotina mantém faixa e não fixa as reps do dia', () => {
    const r: Routine = { id: 'r1', name: 'UP 1', position: 0, exercises: [ex([set({ repMin: 6, repMax: 8 })])] }
    const started = fromRoutine(r, () => 'n')
    expect(started[0].sets[0].done).toBe(false)
    const next = routineFromWorkout(r, [ex([set({ kg: 65, reps: 7, repMin: 6, repMax: 8, rpe: 9 })])])
    expect(next.exercises[0].sets[0]).toEqual({ type: 'normal', kg: 65, reps: null, repMin: 6, repMax: 8 })
  })
  it('fila offline aplica por cima do servidor', () => {
    const base = { routines: [], workouts: [workout], exercises: [], weights: [] }
    const s = applyOps(base, [{ op: 'deleteWorkout', id: 'w1' }])
    expect(s.workouts).toHaveLength(0)
  })
})

describe('validação do que chega na API', () => {
  it('aceita um treino e descarta campos desconhecidos', () => {
    const op = parseOp({ op: 'putWorkout', data: { ...workout, userId: 'outro' } })
    expect(op).toMatchObject({ op: 'putWorkout' })
    expect(op.op === 'putWorkout' && 'userId' in op.data).toBe(false)
  })
  it.each([
    null,
    { op: 'dropTable' },
    { op: 'deleteWorkout', id: '../x' },
    { op: 'putWorkout', data: { ...workout, startedAt: 'ontem' } },
    { op: 'putWorkout', data: { ...workout, exercises: [ex([set({ kg: -1 })])] } }
  ])('rejeita %j', body => {
    expect(() => parseOp(body)).toThrow(Invalid)
  })
})

describe('formato do coach', () => {
  it('resume o treino com data local', () => {
    expect(coachWorkout(workout)).toMatchObject({
      date: '2026-12-04 16:26',
      durationMin: 62,
      volumeKg: 720,
      workingSets: 2,
      exercises: [{ sets: ['aq 20kg x 6', '60kg x 6', '60kg x 6 @RPE8'] }]
    })
  })
  it('busca histórico sem acento', () => {
    const [found] = coachExercises([workout], 'supino reto', 5)
    expect(found).toMatchObject({ timesPerformed: 1, history: [{ e1rmKg: 72 }] })
  })
})

describe('horário do treino', () => {
  const startedAt = new Date(2026, 11, 7, 18, 19).toISOString()
  it('troca só a hora; em andamento, futuro vira véspera', () => {
    const t = new Date(withStartTime(startedAt, '17:00', null))
    expect([t.getDate(), t.getHours(), t.getMinutes()]).toEqual([7, 17, 0])
    const now = new Date(2026, 11, 7, 23, 0).getTime()
    expect(new Date(withStartTime(startedAt, '23:30', now)).getDate()).toBe(6)
  })
  it('fim: duração fixada vence o fim salvo e o relógio', () => {
    const now = Date.parse(startedAt) + 5 * 3600_000
    expect(endOf({ startedAt }, now)).toBe(now)
    expect(endOf({ startedAt, durationSecs: 3600 }, now)).toBe(Date.parse(startedAt) + 3600_000)
  })
})
