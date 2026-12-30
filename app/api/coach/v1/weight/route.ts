import { json, withCoachAuth } from '@/lib/coach-api/auth'
import { coachWeight } from '@/lib/peso/coach'
import { listWeights } from '@/lib/peso/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/coach/v1/weight?days=60 -> pesagens, médias por dia e tendência
export const GET = withCoachAuth(async (req, { userId }) => {
  const raw = Number(new URL(req.url).searchParams.get('days'))
  const days = Number.isFinite(raw) && raw >= 1 ? Math.min(Math.floor(raw), 730) : 60
  const since = new Date(Date.now() - days * 86_400_000)
  return json(coachWeight(await listWeights(userId, { since }), days))
})
