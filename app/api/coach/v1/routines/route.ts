import { json, withCoachAuth } from '@/lib/coach-api/auth'
import { coachRoutine } from '@/lib/treino/coach'
import { listRoutines } from '@/lib/treino/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const GET = withCoachAuth(async (_req, { userId }) => {
  const routines = await listRoutines(userId)
  return json({ routines: routines.map(coachRoutine) })
})
