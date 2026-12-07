import { sha256Hex } from '@/lib/coach-api/auth'
import prismaClient from '@/prisma'
import { GET as getWorkouts } from '@/app/api/coach/v1/workouts/route'
import { GET as getOne } from '@/app/api/coach/v1/workouts/[id]/route'
import { applyOp } from '@/lib/treino/db'

jest.mock('@/prisma', () => ({
  __esModule: true,
  default: {
    trainingWorkout: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn()
    }
  }
}))

const db = (prismaClient as unknown as { trainingWorkout: Record<string, jest.Mock> })
  .trainingWorkout

const KEY = 'treino-test-key-DDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
const req = (path: string, key: string | null = KEY) =>
  new Request(`http://localhost${path}`, {
    headers: key ? { authorization: `Bearer ${key}` } : {}
  })

beforeEach(() => {
  jest.clearAllMocks()
  process.env.COACH_API_KEY_SHA256 = sha256Hex(KEY)
  process.env.COACH_API_USER_ID = 'dono'
  db.findMany.mockResolvedValue([])
  db.findFirst.mockResolvedValue(null)
})

it('coach: 401 sem chave e não toca no banco', async () => {
  const res = await getWorkouts(req('/api/coach/v1/workouts', null), undefined as never)
  expect(res.status).toBe(401)
  expect(db.findMany).not.toHaveBeenCalled()
})

it('coach: filtra pelo dono da chave', async () => {
  await getWorkouts(req('/api/coach/v1/workouts?limit=3'), undefined as never)
  expect(db.findMany.mock.calls[0][0]).toMatchObject({ where: { userId: 'dono' }, take: 3 })
  const res = await getOne(req('/api/coach/v1/workouts/x'), {
    params: Promise.resolve({ id: 'x' })
  })
  expect(res.status).toBe(404)
  expect(db.findFirst.mock.calls[0][0].where).toEqual({ id: 'x', userId: 'dono' })
})

it('gravar e apagar sempre levam o userId no filtro', async () => {
  db.updateMany.mockResolvedValue({ count: 1 })
  await applyOp('eu', {
    op: 'putWorkout',
    data: { id: 'w', routineId: null, title: 't', notes: '', startedAt: new Date(0).toISOString(), endedAt: new Date(0).toISOString(), exercises: [] }
  })
  await applyOp('eu', { op: 'deleteWorkout', id: 'w' })
  expect(db.updateMany.mock.calls[0][0].where).toEqual({ id: 'w', userId: 'eu' })
  expect(db.deleteMany.mock.calls[0][0].where).toEqual({ id: 'w', userId: 'eu' })
  expect(db.create).not.toHaveBeenCalled()
})
