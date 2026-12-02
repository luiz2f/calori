import { json, notFound, withCoachAuth } from '@/lib/coach-api/auth'
import { getDietTree } from '@/lib/coach-api/queries'
import { serializeDiet } from '@/lib/coach-api/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

// GET /api/coach/v1/diets/{id} -> dieta específica (precisa ser do usuário)
export const GET = withCoachAuth<Ctx>(async (_req, { userId }, { params }) => {
  const { id } = await params
  if (!id || id.length > 64) return notFound()
  const diet = await getDietTree(userId, id)
  if (!diet) return notFound()
  return json({ diet: serializeDiet(diet) })
})
