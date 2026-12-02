import prisma from '@/prisma'
import type { DietRow, FoodWithUnitsRow } from './serialize'

/**
 * Consultas somente-leitura da Coach API. Todas filtram pelo userId da chave.
 * Select explícito: nunca expõe e-mail, senha, tokens etc.
 */

const foodSelect = {
  id: true,
  name: true,
  carb: true,
  protein: true,
  fat: true,
  satFat: true,
  fiber: true
} as const

// Mesma árvore/ordenação de actions/diets/meals.ts#getDietMeals.
const dietTreeSelect = {
  id: true,
  name: true,
  index: true,
  archived: true,
  createdAt: true,
  updatedAt: true,
  meals: {
    orderBy: { time: 'asc' },
    select: {
      id: true,
      name: true,
      time: true,
      mealList: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          name: true,
          index: true,
          mealListItems: {
            orderBy: { quantity: 'desc' },
            select: {
              id: true,
              foodId: true,
              unityId: true,
              quantity: true,
              mealListId: true,
              index: true,
              food: { select: foodSelect },
              unity: {
                select: { id: true, foodId: true, un: true, unitMultiplier: true }
              }
            }
          }
        }
      }
    }
  }
} as const

export async function listDiets(userId: string) {
  const diets = await prisma.diet.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      name: true,
      archived: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { meals: true } }
    }
  })
  return diets.map(d => ({
    id: d.id,
    name: d.name,
    archived: d.archived,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
    mealCount: d._count.meals
  }))
}

/** Dieta "atual" = mesma regra do app: 1ª não arquivada por updatedAt desc. */
export async function getCurrentDietTree(userId: string): Promise<DietRow | null> {
  return prisma.diet.findFirst({
    where: { userId, archived: false },
    orderBy: { updatedAt: 'desc' },
    select: dietTreeSelect
  })
}

export async function getDietTree(
  userId: string,
  dietId: string
): Promise<DietRow | null> {
  // findFirst com userId no where: dieta de outro usuário => null => 404.
  return prisma.diet.findFirst({
    where: { id: dietId, userId },
    select: dietTreeSelect
  })
}

export async function searchFoods(
  userId: string,
  opts: { q?: string; limit: number; offset: number }
): Promise<{ items: FoodWithUnitsRow[]; total: number }> {
  const where = {
    AND: [
      { OR: [{ userFood: false }, { userFood: true, userId }] },
      opts.q
        ? { name: { contains: opts.q, mode: 'insensitive' as const } }
        : {}
    ]
  }
  const [items, total] = await Promise.all([
    prisma.food.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: opts.limit,
      skip: opts.offset,
      select: {
        ...foodSelect,
        userFood: true,
        unities: { select: { id: true, un: true, unitMultiplier: true } }
      }
    }),
    prisma.food.count({ where })
  ])
  return { items, total }
}

export async function getBodyInfo(userId: string) {
  return prisma.bodyInfo.findUnique({
    where: { userId },
    select: { weight: true, height: true, bodyfat: true, updatedAt: true }
  })
}
