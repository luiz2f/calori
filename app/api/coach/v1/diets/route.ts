import { json, withCoachAuth } from '@/lib/coach-api/auth'
import { listDiets } from '@/lib/coach-api/queries'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/coach/v1/diets -> lista resumida das dietas do usuário
export const GET = withCoachAuth(async (_req, { userId }) => {
  const diets = await listDiets(userId)
  return json({ diets })
})
