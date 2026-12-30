import prisma from '@/prisma'
import {
  dailyMeans,
  judge,
  REFERENCE_SIZE,
  round1,
  weeklyAverages,
  type Judgement,
  type WeightPoint
} from './rules'

/** Todas as consultas filtram por userId. */

export type WeightSource = 'scale' | 'app' | 'calori'

const select = { id: true, kg: true, measuredAt: true, source: true } as const

const toPoint = (r: {
  id: string
  kg: number
  measuredAt: Date
  source: string
}): WeightPoint => ({
  id: r.id,
  kg: r.kg,
  at: r.measuredAt.toISOString(),
  source: r.source
})

export async function listWeights(
  userId: string,
  opts: { since?: Date; limit?: number } = {}
): Promise<WeightPoint[]> {
  const rows = await prisma.weightLog.findMany({
    where: {
      userId,
      ...(opts.since ? { measuredAt: { gte: opts.since } } : {})
    },
    orderBy: { measuredAt: 'desc' },
    take: opts.limit,
    select
  })
  return rows.map(toPoint)
}

/**
 * Mantém o peso do perfil (que a dieta usa) em dia: média dos dias da última
 * semana de pesagens, para a oscilação diária não mexer nas contas.
 */
export async function syncBodyInfo(userId: string): Promise<number | null> {
  const recent = await listWeights(userId, { limit: 120 })
  if (!recent.length) return null
  const days = dailyMeans(recent)
  const { avg7 } = weeklyAverages(days, days[days.length - 1].date)
  if (avg7 == null) return null
  await prisma.bodyInfo.upsert({
    where: { userId },
    update: { weight: avg7 },
    create: { userId, weight: avg7, height: 0, bodyfat: 0 }
  })
  return avg7
}

const isUniqueConflict = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002'

export type ScaleResult =
  | { status: 'created' | 'duplicate'; entry: WeightPoint; profileKg: number | null }
  | { status: 'rejected'; judgement: Extract<Judgement, { ok: false }> }

/** Leitura da balança: só entra se parecer ser do usuário. Idempotente por `at`. */
export async function recordScale(
  userId: string,
  kg: number,
  at: Date
): Promise<ScaleResult> {
  const same = await prisma.weightLog.findUnique({
    where: { userId_measuredAt: { userId, measuredAt: at } },
    select
  })
  if (same) {
    return { status: 'duplicate', entry: toPoint(same), profileKg: null }
  }

  // pesagens aceitas mais próximas no tempo, antes e depois
  const [before, after, profile] = await Promise.all([
    prisma.weightLog.findMany({
      where: { userId, measuredAt: { lte: at } },
      orderBy: { measuredAt: 'desc' },
      take: REFERENCE_SIZE,
      select
    }),
    prisma.weightLog.findMany({
      where: { userId, measuredAt: { gte: at } },
      orderBy: { measuredAt: 'asc' },
      take: REFERENCE_SIZE,
      select
    }),
    prisma.bodyInfo.findUnique({ where: { userId }, select: { weight: true } })
  ])
  const accepted = [...before, ...after].map(r => ({
    kg: r.kg,
    at: r.measuredAt
  }))
  const judgement = judge(kg, at, accepted, profile?.weight)
  if (!judgement.ok) return { status: 'rejected', judgement }

  let row
  try {
    row = await prisma.weightLog.create({
      data: { userId, kg, measuredAt: at, source: 'scale' },
      select
    })
  } catch (err) {
    if (!isUniqueConflict(err)) throw err
    // duas requisições do mesmo instante ao mesmo tempo
    const again = await prisma.weightLog.findUnique({
      where: { userId_measuredAt: { userId, measuredAt: at } },
      select
    })
    if (!again) throw err
    return { status: 'duplicate', entry: toPoint(again), profileKg: null }
  }
  const profileKg = await syncBodyInfo(userId)
  return { status: 'created', entry: toPoint(row), profileKg }
}

/**
 * Pesagem digitada pelo dono (app de treino): sempre aceita, é a saída quando
 * o peso mudou de verdade além da tolerância.
 */
export async function putManual(
  userId: string,
  entry: { id: string; kg: number; at: Date }
): Promise<void> {
  try {
    const { count } = await prisma.weightLog.updateMany({
      where: { id: entry.id, userId },
      data: { kg: entry.kg, measuredAt: entry.at }
    })
    if (!count) {
      await prisma.weightLog.create({
        data: {
          id: entry.id,
          userId,
          kg: entry.kg,
          measuredAt: entry.at,
          source: 'app'
        }
      })
    }
  } catch (err) {
    // reenvio da fila ou mesmo instante já gravado: nada a fazer
    if (!isUniqueConflict(err)) throw err
  }
  await syncBodyInfo(userId)
}

export async function deleteWeight(userId: string, id: string): Promise<void> {
  await prisma.weightLog.deleteMany({ where: { id, userId } })
  await syncBodyInfo(userId)
}

/** Peso digitado no Calori: entra no histórico (o perfil já foi atualizado). */
export async function logFromCalori(userId: string, kg: number): Promise<void> {
  try {
    await prisma.weightLog.create({
      data: { userId, kg: round1(kg), measuredAt: new Date(), source: 'calori' }
    })
  } catch (err) {
    if (!isUniqueConflict(err)) throw err
  }
}
