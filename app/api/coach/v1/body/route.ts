import { json, notFound, withCoachAuth } from '@/lib/coach-api/auth'
import { getBodyInfo } from '@/lib/coach-api/queries'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/coach/v1/body -> BodyInfo atual (sem histórico; 0 = não informado)
export const GET = withCoachAuth(async (_req, { userId }) => {
  const body = await getBodyInfo(userId)
  if (!body) return notFound()
  return json({
    weight: body.weight,
    height: body.height,
    bodyfat: body.bodyfat,
    updatedAt: body.updatedAt.toISOString(),
    note: 'Registro único, sem histórico. 0 significa "não informado".'
  })
})
