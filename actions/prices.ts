'use server'
import prisma from '@/prisma'
import { getSessionId } from './session'

export type FoodPriceInput = {
  foodId: string
  unityId: string
  price: number
  quantity: number
}

const select = {
  foodId: true,
  unityId: true,
  price: true,
  quantity: true
} as const

export async function getFoodPrices() {
  const userId = await getSessionId()
  return prisma.foodPrice.findMany({ where: { userId }, select })
}

export async function setFoodPrice(input: FoodPriceInput) {
  const userId = await getSessionId()
  const { foodId, unityId } = input
  const price = parseFloat(Number(input.price).toFixed(4))
  const quantity = parseFloat(Number(input.quantity).toFixed(4))

  if (!Number.isFinite(price) || price < 0) throw new Error('Preço inválido')
  if (!Number.isFinite(quantity) || quantity <= 0)
    throw new Error('Quantidade inválida')

  // A unidade precisa ser do alimento, e o alimento precisa ser padrão ou do usuário.
  const unity = await prisma.unity.findFirst({
    where: {
      id: unityId,
      foodId,
      food: { OR: [{ userFood: false }, { userId }] }
    },
    select: { id: true }
  })
  if (!unity) throw new Error('Alimento ou unidade inválidos')

  return prisma.foodPrice.upsert({
    where: { userId_foodId: { userId, foodId } },
    update: { unityId, price, quantity },
    create: { userId, foodId, unityId, price, quantity },
    select
  })
}

export async function deleteFoodPrice(foodId: string) {
  const userId = await getSessionId()
  await prisma.foodPrice.deleteMany({ where: { userId, foodId } })
  return foodId
}
