import { sha256Hex } from '@/lib/coach-api/auth'
import prismaClient from '@/prisma'
import { GET as scaleGet, POST as scalePost } from '@/app/api/scale/v1/weight/route'
import { GET as coachWeight } from '@/app/api/coach/v1/weight/route'
import { GET as coachBody } from '@/app/api/coach/v1/body/route'
import { applyOp } from '@/lib/treino/db'
import { Invalid, parseOp } from '@/lib/treino/validate'
import { applyOps } from '@/lib/treino/stats'

jest.mock('@/prisma', () => ({
  __esModule: true,
  default: {
    weightLog: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn()
    },
    bodyInfo: { findUnique: jest.fn(), upsert: jest.fn() }
  }
}))

const db = prismaClient as unknown as {
  weightLog: Record<string, jest.Mock>
  bodyInfo: Record<string, jest.Mock>
}

const SCALE = 'scale_test-key-EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
const COACH = 'coach-test-key-FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'
const post = (body: unknown, key: string | null = SCALE, type = 'application/json') =>
  new Request('http://localhost/api/scale/v1/weight', {
    method: 'POST',
    headers: {
      ...(key ? { authorization: `Bearer ${key}` } : {}),
      'content-type': type
    },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  })
const none = undefined as never
const recent = new Date(Date.now() - 3600_000).toISOString()
const row = (kg: number, at = new Date(Date.now() - 86_400_000)) => ({
  id: 'x',
  kg,
  measuredAt: at,
  source: 'scale'
})

beforeEach(() => {
  jest.resetAllMocks()
  process.env.SCALE_API_KEY_SHA256 = sha256Hex(SCALE)
  process.env.COACH_API_KEY_SHA256 = sha256Hex(COACH)
  process.env.COACH_API_USER_ID = 'dono'
  db.weightLog.findUnique.mockResolvedValue(null)
  db.weightLog.findMany.mockResolvedValue([])
  db.bodyInfo.findUnique.mockResolvedValue(null)
  db.weightLog.create.mockImplementation(async ({ data }) => ({
    id: 'novo',
    kg: data.kg,
    measuredAt: data.measuredAt,
    source: data.source
  }))
})

describe('POST /api/scale/v1/weight', () => {
  it('401 sem chave, com chave errada e com a chave do coach', async () => {
    for (const key of [null, 'errada', COACH]) {
      const res = await scalePost(post({ kg: 80 }, key), none)
      expect(res.status).toBe(401)
    }
    expect(db.weightLog.create).not.toHaveBeenCalled()
  })

  it('a chave da balança não abre a API do coach', async () => {
    const res = await coachBody(
      new Request('http://localhost/api/coach/v1/body', {
        headers: { authorization: `Bearer ${SCALE}` }
      }),
      none
    )
    expect(res.status).toBe(401)
  })

  it('415 sem JSON e 400 para corpo ruim', async () => {
    expect((await scalePost(post('kg=80', SCALE, 'text/plain'), none)).status).toBe(415)
    expect((await scalePost(post('{', SCALE), none)).status).toBe(400)
    expect((await scalePost(post({ kg: '80' }), none)).status).toBe(400)
    expect((await scalePost(post({ kg: 80, measuredAt: '2026-12-29 07:00' }), none)).status).toBe(400)
    expect((await scalePost(post({ kg: 80, measuredAt: new Date(Date.now() + 3600_000).toISOString() }), none)).status).toBe(400)
    expect((await scalePost(post({ kg: 80, measuredAt: '2020-01-01T00:00:00Z' }), none)).status).toBe(400)
    expect(db.weightLog.create).not.toHaveBeenCalled()
  })

  it('201 grava com o userId da env, atualiza o perfil com a média', async () => {
    db.weightLog.findMany.mockResolvedValue([row(79.8)])
    const res = await scalePost(post({ kg: 80.2, measuredAt: recent }), none)
    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body).toMatchObject({ accepted: true, duplicate: false, kg: 80.2 })
    expect(db.weightLog.create.mock.calls[0][0].data).toMatchObject({
      userId: 'dono',
      kg: 80.2,
      source: 'scale'
    })
    expect(db.bodyInfo.upsert).toHaveBeenCalled()
  })

  it('422 e nada gravado quando parece outra pessoa', async () => {
    db.weightLog.findMany.mockResolvedValue([row(80), row(79.6)])
    const res = await scalePost(post({ kg: 62.3, measuredAt: recent }), none)
    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({
      accepted: false,
      reason: 'far_from_recent',
      referenceKg: 79.8
    })
    expect(db.weightLog.create).not.toHaveBeenCalled()
    expect(db.bodyInfo.upsert).not.toHaveBeenCalled()
  })

  it('reenvio do mesmo instante devolve 200 sem gravar de novo', async () => {
    db.weightLog.findUnique.mockResolvedValue(row(80))
    const res = await scalePost(post({ kg: 80, measuredAt: recent }), none)
    expect(res.status).toBe(200)
    expect((await res.json()).duplicate).toBe(true)
    expect(db.weightLog.create).not.toHaveBeenCalled()
  })

  it('GET devolve a última pesagem e as regras', async () => {
    db.weightLog.findMany.mockResolvedValue([row(80)])
    const res = await scaleGet(
      new Request('http://localhost/api/scale/v1/weight', {
        headers: { authorization: `Bearer ${SCALE}` }
      }),
      none
    )
    const body = await res.json()
    expect(body.latest.kg).toBe(80)
    expect(body.rules.toleranceKg.max).toBe(4)
  })
})

describe('coach: GET /api/coach/v1/weight', () => {
  it('401 sem chave; com chave devolve resumo', async () => {
    const url = 'http://localhost/api/coach/v1/weight?days=30'
    expect((await coachWeight(new Request(url), none)).status).toBe(401)
    db.weightLog.findMany.mockResolvedValue([row(80), row(81, new Date(Date.now() - 2 * 86_400_000))])
    const res = await coachWeight(
      new Request(url, { headers: { authorization: `Bearer ${COACH}` } }),
      none
    )
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.current.kg).toBe(80)
    expect(body.entries).toHaveLength(2)
    expect(body.windowDays).toBe(30)
  })
})

describe('app de treino: ops de peso', () => {
  const at = new Date(Date.now() - 60_000).toISOString()

  it('valida kg e data', () => {
    expect(parseOp({ op: 'putWeight', data: { id: 'a1', kg: 80.04, at } })).toEqual({
      op: 'putWeight',
      data: { id: 'a1', kg: 80.04, at, source: 'app' }
    })
    for (const data of [
      { id: 'a1', kg: 5, at },
      { id: 'a1', kg: 900, at },
      { id: 'a1', kg: 'x', at },
      { id: 'a1', kg: 80, at: new Date(Date.now() + 86_400_000).toISOString() },
      { id: 'a b', kg: 80, at }
    ]) {
      expect(() => parseOp({ op: 'putWeight', data })).toThrow(Invalid)
    }
  })

  it('grava manual sempre (mesmo longe do peso recente) e ignora conflito de instante', async () => {
    db.weightLog.updateMany.mockResolvedValue({ count: 0 })
    db.weightLog.findMany.mockResolvedValue([row(80)])
    await applyOp('dono', { op: 'putWeight', data: { id: 'a1', kg: 70, at, source: 'app' } })
    expect(db.weightLog.create.mock.calls[0][0].data).toMatchObject({
      id: 'a1',
      userId: 'dono',
      source: 'app'
    })
    db.weightLog.create.mockRejectedValueOnce({ code: 'P2002' })
    await expect(
      applyOp('dono', { op: 'putWeight', data: { id: 'a2', kg: 70, at, source: 'app' } })
    ).resolves.toBeUndefined()
  })

  it('apagar filtra pelo usuário', async () => {
    await applyOp('dono', { op: 'deleteWeight', id: 'a1' })
    expect(db.weightLog.deleteMany).toHaveBeenCalledWith({
      where: { id: 'a1', userId: 'dono' }
    })
  })

  it('applyOps mantém a lista ordenada e aplica apagar', () => {
    const base = { routines: [], workouts: [], exercises: [], weights: [] }
    const s1 = applyOps(base, [
      { op: 'putWeight', data: { id: 'a', kg: 80, at: '2026-12-01T10:00:00.000Z', source: 'app' } },
      { op: 'putWeight', data: { id: 'b', kg: 81, at: '2026-12-02T10:00:00.000Z', source: 'app' } }
    ])
    expect(s1.weights.map(w => w.id)).toEqual(['b', 'a'])
    expect(applyOps(s1, [{ op: 'deleteWeight', id: 'b' }]).weights.map(w => w.id)).toEqual(['a'])
    // espelho antigo, sem `weights`
    expect(applyOps({ ...base, weights: undefined } as never, []).weights).toEqual([])
  })
})
