import { json, notFound, withCoachAuth } from '@/lib/coach-api/auth'
import { getCurrentDietTree } from '@/lib/coach-api/queries'
import { serializeDiet } from '@/lib/coach-api/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/coach/v1/diets/current -> dieta mais recentemente editada (não arquivada)
export const GET = withCoachAuth(async (_req, { userId }) => {
  const diet = await getCurrentDietTree(userId)
  if (!diet) return notFound()
  return json({ diet: serializeDiet(diet), selection: 'most_recently_updated' })
})
