import { json, withCoachAuth } from '@/lib/coach-api/auth'
import { toInt } from '@/lib/coach-api/params'
import { coachExercises } from '@/lib/treino/coach'
import { listWorkouts } from '@/lib/treino/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/coach/v1/exercises?q=supino&limit= -> histórico por exercício
export const GET = withCoachAuth(async (req, { userId }) => {
  const sp = new URL(req.url).searchParams
  const q = sp.get('q')?.trim().slice(0, 100)
  if (!q) return json({ error: 'missing_q' }, 400)
  const limit = toInt(sp.get('limit'), 8, 1, 50)
  const workouts = await listWorkouts(userId)
  return json({ exercises: coachExercises(workouts, q, limit) })
})
