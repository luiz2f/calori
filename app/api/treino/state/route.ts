import { auth } from '@/auth'
import { json } from '@/lib/coach-api/auth'
import {
  listCustomExercises,
  listWeightEntries,
  listRoutines,
  listWorkouts
} from '@/lib/treino/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const userId = (await auth())?.userId
  if (!userId) return json({ error: 'unauthorized' }, 401)

  const [routines, workouts, exercises, weights] = await Promise.all([
    listRoutines(userId),
    listWorkouts(userId),
    listCustomExercises(userId),
    listWeightEntries(userId)
  ])
  return json({ userId, routines, workouts, exercises, weights })
}
