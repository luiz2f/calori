import { json, withScaleAuth } from '@/lib/coach-api/auth'
import { listWeights, recordScale } from '@/lib/peso/db'
import {
  BASE_TOLERANCE_KG,
  MAX_KG,
  MAX_TOLERANCE_KG,
  MIN_KG,
  round2,
  TOLERANCE_PER_DAY_KG
} from '@/lib/peso/rules'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_AGE_MS = 30 * 86_400_000
const MAX_FUTURE_MS = 5 * 60_000

/**
 * POST /api/scale/v1/weight  { kg: 79.4, measuredAt?: "2026-12-29T07:12:03-03:00" }
 *
 *  201 gravou · 200 já existia (mesmo measuredAt) · 422 parece outra pessoa
 *  400 corpo inválido · 401 chave errada · 415 sem JSON
 * Contrato completo para quem escreve o script: docs/PESO.md
 */
export const POST = withScaleAuth(async (req, { userId }) => {
  if (!req.headers.get('content-type')?.startsWith('application/json')) {
    return json({ error: 'unsupported_media_type' }, 415)
  }
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid', detail: 'JSON inválido' }, 400)
  }
  const o = (body && typeof body === 'object' ? body : {}) as Record<
    string,
    unknown
  >

  if (typeof o.kg !== 'number' || !Number.isFinite(o.kg)) {
    return json({ error: 'invalid', detail: 'kg deve ser um número' }, 400)
  }
  const kg = round2(o.kg)

  const now = Date.now()
  let at = new Date(now)
  if (o.measuredAt !== undefined) {
    if (typeof o.measuredAt !== 'string') {
      return json({ error: 'invalid', detail: 'measuredAt deve ser texto ISO 8601' }, 400)
    }
    // sem fuso o servidor chutaria UTC: exige Z ou ±hh:mm
    if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(o.measuredAt.trim())) {
      return json({ error: 'invalid', detail: 'measuredAt precisa de fuso (Z ou -03:00)' }, 400)
    }
    at = new Date(o.measuredAt)
    if (Number.isNaN(at.getTime())) {
      return json({ error: 'invalid', detail: 'measuredAt inválido' }, 400)
    }
  }
  if (at.getTime() > now + MAX_FUTURE_MS) {
    return json({ error: 'invalid', detail: 'measuredAt no futuro' }, 400)
  }
  if (at.getTime() < now - MAX_AGE_MS) {
    return json({ error: 'invalid', detail: 'measuredAt com mais de 30 dias' }, 400)
  }
  // o fuso pode vir com milissegundos: o banco guarda em ms, então normaliza
  at = new Date(Math.floor(at.getTime() / 1000) * 1000)

  const result = await recordScale(userId, kg, at)

  if (result.status === 'rejected') {
    const j = result.judgement
    return json(
      {
        accepted: false,
        reason: j.reason,
        referenceKg: j.referenceKg,
        diffKg: j.diffKg,
        toleranceKg: j.toleranceKg,
        message:
          j.reason === 'out_of_range'
            ? `Fora de ${MIN_KG}–${MAX_KG} kg: confira a unidade da balança.`
            : 'Longe do peso recente: tratado como outra pessoa e não registrado.'
      },
      422
    )
  }
  return json(
    {
      accepted: true,
      duplicate: result.status === 'duplicate',
      id: result.entry.id,
      kg: result.entry.kg,
      measuredAt: result.entry.at,
      profileKg: result.profileKg
    },
    result.status === 'created' ? 201 : 200
  )
})

/** GET: última pesagem aceita e as regras em vigor (para depurar o script). */
export const GET = withScaleAuth(async (_req, { userId }) => {
  const [latest] = await listWeights(userId, { limit: 1 })
  return json({
    latest: latest ? { kg: latest.kg, measuredAt: latest.at } : null,
    rules: {
      minKg: MIN_KG,
      maxKg: MAX_KG,
      toleranceKg: {
        base: BASE_TOLERANCE_KG,
        perDay: TOLERANCE_PER_DAY_KG,
        max: MAX_TOLERANCE_KG
      }
    }
  })
})
