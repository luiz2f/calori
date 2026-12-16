import type { MealItem } from '@/app/(authenticated)/layout'

/** Preço que o usuário paga por `quantity` de `unityId` de um alimento. */
export type FoodPrice = {
  foodId: string
  unityId: string
  price: number
  quantity: number
}

/** Só o que precisamos de um alimento para converter o preço: multiplicador de cada unidade. */
export type UnityLookup = Map<string, Map<string, number>> // foodId -> unityId -> unitMultiplier

export const DAYS_IN_WEEK = 7
export const DAYS_IN_MONTH = 30

export const formatBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/**
 * Preço de 1 "unidade de referência" do alimento (a mesma base dos macros:
 * macro × quantidade × unitMultiplier). null se não der para calcular.
 */
export function pricePerReference(
  price: FoodPrice | undefined,
  unities: UnityLookup
): number | null {
  if (!price) return null
  const mult = unities.get(price.foodId)?.get(price.unityId)
  if (!mult || !price.quantity || price.quantity <= 0) return null
  return price.price / (price.quantity * mult)
}

/** Custo de um item da refeição; null quando o alimento ainda não tem preço. */
export function itemCost(
  item: Pick<MealItem, 'foodId' | 'quantity'> & {
    unity: { unitMultiplier: number }
  },
  prices: Map<string, FoodPrice>,
  unities: UnityLookup
): number | null {
  const perRef = pricePerReference(prices.get(item.foodId), unities)
  if (perRef == null) return null
  return perRef * item.quantity * (item.unity?.unitMultiplier ?? 0)
}

/** Soma os itens com preço e conta (e lista) os alimentos que ainda estão sem. */
export function sumCosts(
  items: (Pick<MealItem, 'foodId' | 'quantity'> & {
    unity: { unitMultiplier: number }
  })[],
  prices: Map<string, FoodPrice>,
  unities: UnityLookup
) {
  let total = 0
  const missing = new Set<string>()
  for (const item of items) {
    const cost = itemCost(item, prices, unities)
    if (cost == null) missing.add(item.foodId)
    else total += cost
  }
  return { total, missing }
}

export function periodTotals(daily: number) {
  return {
    daily,
    weekly: daily * DAYS_IN_WEEK,
    monthly: daily * DAYS_IN_MONTH
  }
}
