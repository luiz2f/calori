import { json, withCoachAuth } from '@/lib/coach-api/auth'
import { toInt } from '@/lib/coach-api/params'
import { coachWorkout } from '@/lib/treino/coach'
import { listWorkouts } from '@/lib/treino/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/coach/v1/workouts?limit=&offset=&since=AAAA-MM-DD -> mais recentes
export const GET = withCoachAuth(async (req, { userId }) => {
  const sp = new URL(req.url).searchParams
  const limit = toInt(sp.get('limit'), 10, 1, 100)
  const offset = toInt(sp.get('offset'), 0, 0, 100000)
  const raw = sp.get('since')
  const since = raw ? new Date(`${raw}T00:00:00-03:00`) : undefined
  if (since && Number.isNaN(since.getTime())) {
    return json({ error: 'invalid_since' }, 400)
  }
  const workouts = await listWorkouts(userId, { limit, offset, since })
  return json({ workouts: workouts.map(coachWorkout), limit, offset })
})
