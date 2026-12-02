import { sha256Hex } from '@/lib/coach-api/auth'
import prismaClient from '@/prisma'
import { GET as getDiets } from '@/app/api/coach/v1/diets/route'
import { GET as getCurrent } from '@/app/api/coach/v1/diets/current/route'
import { GET as getDiet } from '@/app/api/coach/v1/diets/[id]/route'
import { GET as getFoods } from '@/app/api/coach/v1/foods/route'
import { GET as getBody } from '@/app/api/coach/v1/body/route'
import { dietFixture } from './fixtures'

// Prisma 100% mockado: nenhum acesso a banco.
jest.mock('@/prisma', () => ({
  __esModule: true,
  default: {
    diet: { findMany: jest.fn(), findFirst: jest.fn() },
    food: { findMany: jest.fn(), count: jest.fn() },
    bodyInfo: { findUnique: jest.fn() }
  }
}))

const prisma = prismaClient as unknown as {
  diet: { findMany: jest.Mock; findFirst: jest.Mock }
  food: { findMany: jest.Mock; count: jest.Mock }
  bodyInfo: { findUnique: jest.Mock }
}

const KEY = 'route-test-key-CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
const USER = 'user_fixed'
const req = (path: string, key: string | null = KEY) =>
  new Request(`http://localhost${path}`, {
    headers: key ? { authorization: `Bearer ${key}` } : {}
  })
const noCtx = undefined as never

beforeEach(() => {
  jest.clearAllMocks()
  process.env.COACH_API_KEY_SHA256 = sha256Hex(KEY)
  process.env.COACH_API_USER_ID = USER
})

describe('coach-api routes (prisma mockado)', () => {
  it('401 sem chave e não toca no banco', async () => {
    const res = await getDiets(req('/api/coach/v1/diets', null), noCtx)
    expect(res.status).toBe(401)
    expect(prisma.diet.findMany).not.toHaveBeenCalled()
  })

  it('401 com chave errada', async () => {
    const res = await getBody(req('/api/coach/v1/body', 'errada'), noCtx)
    expect(res.status).toBe(401)
    expect(prisma.bodyInfo.findUnique).not.toHaveBeenCalled()
  })

  it('GET /diets filtra pelo userId da env', async () => {
    prisma.diet.findMany.mockResolvedValue([
      {
        id: 'd1',
        name: 'A',
        archived: false,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        _count: { meals: 3 }
      }
    ])
    const res = await getDiets(req('/api/coach/v1/diets'), noCtx)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(prisma.diet.findMany.mock.calls[0][0].where).toEqual({
      userId: USER
    })
    expect((await res.json()).diets[0]).toMatchObject({
      id: 'd1',
      mealCount: 3
    })
  })

  it('GET /diets/current usa não arquivada + updatedAt desc', async () => {
    prisma.diet.findFirst.mockResolvedValue(dietFixture)
    const res = await getCurrent(req('/api/coach/v1/diets/current'), noCtx)
    expect(res.status).toBe(200)
    const args = prisma.diet.findFirst.mock.calls[0][0]
    expect(args.where).toEqual({ userId: USER, archived: false })
    expect(args.orderBy).toEqual({ updatedAt: 'desc' })
    expect((await res.json()).diet.totals.default.kcal).toBe(585)
  })

  it('GET /diets/current sem dieta -> 404', async () => {
    prisma.diet.findFirst.mockResolvedValue(null)
    const res = await getCurrent(req('/api/coach/v1/diets/current'), noCtx)
    expect(res.status).toBe(404)
  })

  it('GET /diets/{id} de outro usuário -> 404', async () => {
    prisma.diet.findFirst.mockResolvedValue(null)
    const res = await getDiet(req('/api/coach/v1/diets/alheia'), {
      params: Promise.resolve({ id: 'alheia' })
    })
    expect(res.status).toBe(404)
    expect(prisma.diet.findFirst.mock.calls[0][0].where).toEqual({
      id: 'alheia',
      userId: USER
    })
  })

  it('GET /foods aplica q, limit e escopo base+usuário', async () => {
    prisma.food.findMany.mockResolvedValue([])
    prisma.food.count.mockResolvedValue(0)
    const res = await getFoods(
      req('/api/coach/v1/foods?q=frango&limit=9999'),
      noCtx
    )
    expect(res.status).toBe(200)
    const args = prisma.food.findMany.mock.calls[0][0]
    expect(args.take).toBe(500)
    expect(args.where.AND[0]).toEqual({
      OR: [{ userFood: false }, { userFood: true, userId: USER }]
    })
    expect(args.where.AND[1]).toEqual({
      name: { contains: 'frango', mode: 'insensitive' }
    })
  })

  it('GET /body devolve só peso/altura/%gordura', async () => {
    prisma.bodyInfo.findUnique.mockResolvedValue({
      weight: 80,
      height: 0,
      bodyfat: 0,
      updatedAt: new Date(0)
    })
    const res = await getBody(req('/api/coach/v1/body'), noCtx)
    expect(res.status).toBe(200)
    expect(prisma.bodyInfo.findUnique.mock.calls[0][0].where).toEqual({
      userId: USER
    })
    expect(await res.json()).toMatchObject({ weight: 80, height: 0 })
  })

  it('erro interno -> 500 genérico', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    prisma.bodyInfo.findUnique.mockRejectedValue(new Error('db down'))
    const res = await getBody(req('/api/coach/v1/body'), noCtx)
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'internal_error' })
  })
})
