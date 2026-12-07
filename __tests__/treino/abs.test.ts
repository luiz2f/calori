import { absGroups, chooseAbs, planRoutines } from '@/lib/treino/abs'
import { routineFromWorkout, structureChanged } from '@/lib/treino/session'
import type { ExerciseEntry, Routine } from '@/lib/treino/types'
import { parseOp } from '@/lib/treino/validate'

const ex = (name: string, muscle = 'Abdômen'): ExerciseEntry => ({
  uid: name.replace(/\W/g, ''),
  name,
  muscle,
  kind: 'weight',
  note: '',
  rest: 60,
  superset: null,
  sets: [{ type: 'normal', kg: null, reps: null }]
})
const routine = (id: string, list: ExerciseEntry[]): Routine => ({
  id,
  name: id,
  position: 0,
  exercises: list
})
let n = 0
const uid = () => `u${n++}`

const plan = routine('up2', [ex('Supino', 'Peito')])
const a = routine('abs-a', [ex('Giro'), ex('Prancha')])
const b = routine('abs-b', [ex('Infra')])

it('sem grupo salvo, sugere o abdômen que já está nas rotinas', () => {
  const lo = routine('lo1', [ex('Agacho', 'Quadríceps'), ex('Giro')])
  expect(absGroups([plan, lo])).toMatchObject({
    provisional: true,
    groups: [{ id: 'abs-ficha-lo1', name: 'Abs do lo1' }]
  })
  expect(absGroups([plan, lo, b])).toMatchObject({
    provisional: false,
    groups: [{ id: 'abs-b' }]
  })
  expect(planRoutines([plan, lo, b]).map(r => r.id)).toEqual(['up2', 'lo1'])
})

it('trocar de grupo preserva o que já foi marcado', () => {
  let list = chooseAbs(plan.exercises, a, uid)
  expect(list.map(e => e.name)).toEqual(['Supino', 'Giro', 'Prancha'])
  list[1] = { ...list[1], sets: [{ ...list[1].sets[0], done: true }] }
  list = chooseAbs(list, b, uid)
  expect(list.map(e => e.name)).toEqual(['Supino', 'Giro', 'Infra'])
  list = chooseAbs(list, null, uid)
  expect(list.map(e => e.name)).toEqual(['Supino', 'Giro'])
})

it('o abdômen do dia não entra na rotina', () => {
  const list = chooseAbs(plan.exercises, a, uid)
  expect(structureChanged(plan, list)).toBe(false)
  expect(routineFromWorkout(plan, list).exercises).toHaveLength(1)
})

it('a marca de abdômen sobrevive à validação da API', () => {
  const list = chooseAbs(plan.exercises, a, uid)
  const op = parseOp({ op: 'putRoutine', data: routine('x', list) })
  expect(op.op === 'putRoutine' && op.data.exercises[1].abs).toBe('abs-a')
})
