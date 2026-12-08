import { json, withCoachAuth } from '@/lib/coach-api/auth'
import { absGroups, planRoutines } from '@/lib/treino/abs'
import { coachRoutine } from '@/lib/treino/coach'
import { listRoutines } from '@/lib/treino/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const GET = withCoachAuth(async (_req, { userId }) => {
  const all = await listRoutines(userId)
  const abs = absGroups(all)
  return json({
    routines: planRoutines(all).map(coachRoutine),
    absGroups: abs.groups.map(coachRoutine),
    // true = ainda sem grupos salvos; os de cima são copiados da ficha
    absGroupsProvisional: abs.provisional
  })
})
