import { calculateMacros } from '@/utils/calculateMacros'
import type { MealVarMacro } from '@/app/context/useMacroContext'

/**
 * Transformadores puros (sem Prisma) usados pela Coach API.
 *
 * Fórmula do app (utils/calculateMacros.ts):
 *   gramas = food.<macro> * quantity * unity.unitMultiplier
 *   kcal   = round((carb + prot) * 4 + fat * 9)
 */

export const FORMULA =
  'grams = food.<macro> * quantity * unitMultiplier; kcal = round((carb + prot) * 4 + fat * 9)'

// ---------- Tipos de entrada (formato do select do Prisma) ----------

export type FoodRow = {
  id: string
  name: string
  carb: number
  protein: number
  fat: number
  satFat: number
  fiber: number
}

export type ItemRow = {
  id: string
  foodId: string
  unityId: string
  quantity: number
  mealListId: string
  index: number
  food: FoodRow
  unity: { id: string; foodId: string; un: string; unitMultiplier: number }
}

export type VariationRow = {
  id: string
  name: string
  index: number
  mealListItems: ItemRow[]
}

export type MealRow = {
  id: string
  name: string
  time: string
  mealList: VariationRow[]
}

export type DietRow = {
  id: string
  name: string
  index: number
  archived: boolean
  createdAt: Date
  updatedAt: Date
  meals: MealRow[]
}

// ---------- Tipos de saída ----------

export type Macros = {
  carb: number
  prot: number
  fat: number
  kcal: number
}

export type MacrosExtended = Macros & { satFat: number; fiber: number }

const round1 = (n: number) => Math.round(n * 10) / 10

function variationMacros(items: ItemRow[]): MacrosExtended {
  // carb/prot/fat/kcal: exatamente o util do app (valores inteiros).
  const base = calculateMacros({
    id: '',
    name: '',
    mealListItems: items
  } as unknown as MealVarMacro)
  // satFat e fiber não são calculados pelo app; mesma fórmula, 1 casa decimal.
  let satFat = 0
  let fiber = 0
  for (const item of items) {
    const factor = item.quantity * (item.unity?.unitMultiplier ?? 0)
    satFat += (item.food?.satFat ?? 0) * factor
    fiber += (item.food?.fiber ?? 0) * factor
  }
  return { ...base, satFat: round1(satFat), fiber: round1(fiber) }
}

/** Soma de macros como o app faz no total do dia (useMacroContext). */
function sumMacros(list: Macros[]): Macros {
  const t = list.reduce(
    (acc, m) => {
      acc.carb += m.carb
      acc.prot += m.prot
      acc.fat += m.fat
      return acc
    },
    { carb: 0, prot: 0, fat: 0 }
  )
  return {
    carb: Math.round(t.carb),
    prot: Math.round(t.prot),
    fat: Math.round(t.fat),
    kcal: Math.round((t.carb + t.prot) * 4 + t.fat * 9)
  }
}

export function serializeItem(item: ItemRow) {
  return {
    id: item.id,
    food: {
      id: item.food.id,
      name: item.food.name,
      // macros por "porção de referência" (unitMultiplier = 1)
      carb: item.food.carb,
      protein: item.food.protein,
      fat: item.food.fat,
      satFat: item.food.satFat,
      fiber: item.food.fiber
    },
    quantity: item.quantity,
    unit: item.unity.un.replace(/"/g, ''),
    unitId: item.unity.id,
    unitMultiplier: item.unity.unitMultiplier,
    totals: variationMacros([item])
  }
}

export function serializeVariation(v: VariationRow) {
  return {
    id: v.id,
    name: v.name,
    index: v.index,
    items: v.mealListItems.map(serializeItem),
    totals: variationMacros(v.mealListItems)
  }
}

export function serializeMeal(meal: MealRow) {
  const variations = meal.mealList.map(serializeVariation)
  const kcals = variations.map(v => v.totals.kcal)
  return {
    id: meal.id,
    name: meal.name,
    time: meal.time,
    variations,
    // Variações são alternativas (opção 1, opção 2...), não se somam.
    // "default" = 1ª variação, que é a que o app usa no total do dia.
    totals: variations[0]?.totals ?? null,
    kcalRange: kcals.length
      ? { min: Math.min(...kcals), max: Math.max(...kcals) }
      : null
  }
}

export function serializeDiet(diet: DietRow) {
  const meals = diet.meals.map(serializeMeal)
  const withVariations = meals.filter(m => m.variations.length > 0)
  const pick = (fn: (vs: Macros[]) => Macros) =>
    sumMacros(withVariations.map(m => fn(m.variations.map(v => v.totals))))
  const byKcal = (a: Macros, b: Macros) => a.kcal - b.kcal

  return {
    id: diet.id,
    name: diet.name,
    archived: diet.archived,
    createdAt: diet.createdAt.toISOString(),
    updatedAt: diet.updatedAt.toISOString(),
    meals,
    totals: {
      // Igual ao app: soma da 1ª variação de cada refeição.
      default: pick(vs => vs[0]),
      // Faixa possível escolhendo a variação mais leve/mais pesada de cada refeição.
      min: pick(vs => [...vs].sort(byKcal)[0]),
      max: pick(vs => [...vs].sort(byKcal)[vs.length - 1])
    },
    formula: FORMULA
  }
}

// ---------- Foods ----------

export type FoodWithUnitsRow = FoodRow & {
  userFood: boolean
  unities: { id: string; un: string; unitMultiplier: number }[]
}

export function serializeFood(food: FoodWithUnitsRow) {
  return {
    id: food.id,
    name: food.name,
    source: food.userFood ? 'user' : 'base',
    // Macros por porção de referência (normalmente 100 g; ver unitMultiplier).
    carb: food.carb,
    protein: food.protein,
    fat: food.fat,
    satFat: food.satFat,
    fiber: food.fiber,
    kcalRef: Math.round((food.carb + food.protein) * 4 + food.fat * 9),
    units: food.unities.map(u => ({
      id: u.id,
      un: u.un.replace(/"/g, ''),
      unitMultiplier: u.unitMultiplier
    }))
  }
}
