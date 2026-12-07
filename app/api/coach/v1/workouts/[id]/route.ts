import { json, notFound, withCoachAuth } from '@/lib/coach-api/auth'
import { coachWorkout } from '@/lib/treino/coach'
import { getWorkout } from '@/lib/treino/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const GET = withCoachAuth<{ params: Promise<{ id: string }> }>(
  async (_req, { userId }, { params }) => {
    const workout = await getWorkout(userId, (await params).id)
    return workout ? json({ workout: coachWorkout(workout) }) : notFound()
  }
)
