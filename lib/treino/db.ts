import prisma from '@/prisma'
import { deleteWeight, listWeights, putManual } from '@/lib/peso/db'
import type { Prisma } from '@prisma/client'
import type {
  CustomExercise,
  ExerciseEntry,
  Kind,
  Op,
  Routine,
  WeightEntry,
  Workout
} from './types'

/** Todas as consultas filtram por userId: um usuário nunca toca no de outro. */

type WorkoutRow = {
  id: string
  routineId: string | null
  title: string
  notes: string
  startedAt: Date
  endedAt: Date
  exercises: Prisma.JsonValue
}

const workoutSelect = {
  id: true,
  routineId: true,
  title: true,
  notes: true,
  startedAt: true,
  endedAt: true,
  exercises: true
} as const

export const toWorkout = (w: WorkoutRow): Workout => ({
  id: w.id,
  routineId: w.routineId,
  title: w.title,
  notes: w.notes,
  startedAt: w.startedAt.toISOString(),
  endedAt: w.endedAt.toISOString(),
  exercises: w.exercises as unknown as ExerciseEntry[]
})

export async function listRoutines(userId: string): Promise<Routine[]> {
  const rows = await prisma.trainingRoutine.findMany({
    where: { userId },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, name: true, position: true, exercises: true }
  })
  return rows.map(r => ({
    ...r,
    exercises: r.exercises as unknown as ExerciseEntry[]
  }))
}

export async function listWorkouts(
  userId: string,
  opts: { limit?: number; offset?: number; since?: Date } = {}
): Promise<Workout[]> {
  const rows = await prisma.trainingWorkout.findMany({
    where: {
      userId,
      ...(opts.since ? { startedAt: { gte: opts.since } } : {})
    },
    orderBy: { startedAt: 'desc' },
    take: opts.limit,
    skip: opts.offset,
    select: workoutSelect
  })
  return rows.map(toWorkout)
}

export async function getWorkout(
  userId: string,
  id: string
): Promise<Workout | null> {
  const row = await prisma.trainingWorkout.findFirst({
    where: { id, userId },
    select: workoutSelect
  })
  return row ? toWorkout(row) : null
}

export async function listCustomExercises(
  userId: string
): Promise<CustomExercise[]> {
  const rows = await prisma.trainingExercise.findMany({
    where: { userId },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, muscle: true, kind: true }
  })
  return rows.map(r => ({ ...r, kind: r.kind as Kind }))
}

/** Últimas pesagens para o espelho do app (o histórico todo fica no servidor). */
export const listWeightEntries = (userId: string): Promise<WeightEntry[]> =>
  listWeights(userId, { limit: 500 })

const json = (v: unknown) => v as Prisma.InputJsonValue

export async function applyOp(userId: string, op: Op): Promise<void> {
  switch (op.op) {
    case 'putWorkout': {
      const { id, exercises, startedAt, endedAt, ...rest } = op.data
      const data = {
        ...rest,
        exercises: json(exercises),
        startedAt: new Date(startedAt),
        endedAt: new Date(endedAt)
      }
      // updateMany + create: um id de outro usuário nunca é sobrescrito
      const { count } = await prisma.trainingWorkout.updateMany({
        where: { id, userId },
        data
      })
      if (!count) {
        await prisma.trainingWorkout.create({ data: { id, userId, ...data } })
      }
      return
    }
    case 'putRoutine': {
      const { id, exercises, ...rest } = op.data
      const data = { ...rest, exercises: json(exercises) }
      const { count } = await prisma.trainingRoutine.updateMany({
        where: { id, userId },
        data
      })
      if (!count) {
        await prisma.trainingRoutine.create({ data: { id, userId, ...data } })
      }
      return
    }
    case 'putExercise': {
      const { id, name, muscle, kind } = op.data
      await prisma.trainingExercise.upsert({
        where: { userId_name: { userId, name } },
        update: { muscle, kind },
        create: { id, userId, name, muscle, kind }
      })
      return
    }
    case 'putWeight':
      await putManual(userId, {
        id: op.data.id,
        kg: op.data.kg,
        at: new Date(op.data.at)
      })
      return
    case 'deleteWeight':
      await deleteWeight(userId, op.id)
      return
    case 'deleteWorkout':
      await prisma.trainingWorkout.deleteMany({
        where: { id: op.id, userId }
      })
      return
    case 'deleteRoutine':
      await prisma.trainingRoutine.deleteMany({
        where: { id: op.id, userId }
      })
      return
  }
}
