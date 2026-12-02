import { calculateMacros } from '@/utils/calculateMacros'
import type { MealVarMacro } from '@/app/context/useMacroContext'
import {
  serializeDiet,
  serializeFood,
  serializeItem
} from '@/lib/coach-api/serialize'
import { dietFixture, foodFixture } from './fixtures'

describe('coach-api serialize', () => {
  const diet = serializeDiet(dietFixture)

  it('item: macros = food.macro * quantity * unitMultiplier; kcal = 4c + 4p + 9g', () => {
    // 150 g de arroz: carb 42.15, prot 3.75, fat 0.3 -> kcal round(45.9*4 + 2.7) = 186
    const it = serializeItem(dietFixture.meals[1].mealList[0].mealListItems[0])
    expect(it.totals).toEqual({
      carb: 42,
      prot: 4,
      fat: 0,
      kcal: 186,
      satFat: 0.2,
      fiber: 2.4
    })
    expect(it.unit).toBe('g')
    expect(it.food).toMatchObject({
      name: 'Arroz Branco Cozido',
      carb: 28.1,
      protein: 2.5
    })
  })

  it('remove aspas do nome da unidade (como o app)', () => {
    expect(diet.meals[0].variations[0].items[0].unit).toBe('unidade')
  })

  it('totais da variação batem com utils/calculateMacros do app', () => {
    for (const meal of dietFixture.meals) {
      meal.mealList.forEach((v, i) => {
        const expected = calculateMacros(v as unknown as MealVarMacro)
        const got = diet.meals.find(m => m.id === meal.id)!.variations[i].totals
        expect({
          carb: got.carb,
          prot: got.prot,
          fat: got.fat,
          kcal: got.kcal
        }).toEqual(expected)
      })
    }
  })

  it('refeição: totals = 1ª variação; kcalRange = min/max', () => {
    const almoco = diet.meals[1]
    // var1: carb 42.15, prot 42.15, fat 3.3 -> kcal 367
    // var2: prot 64, fat 5 -> kcal 301
    expect(almoco.totals).toMatchObject({ kcal: 367 })
    expect(almoco.kcalRange).toEqual({ min: 301, max: 367 })
    expect(diet.meals[2].totals).toBeNull()
    expect(diet.meals[2].kcalRange).toBeNull()
  })

  it('dieta: default soma a 1ª variação de cada refeição; min/max', () => {
    // café: carb 18.8, prot 14.21, fat 9.57 -> 19/14/10, kcal 218
    expect(diet.meals[0].totals).toMatchObject({
      carb: 19,
      prot: 14,
      fat: 10,
      kcal: 218
    })
    // default = soma dos valores já arredondados (como useMacroContext)
    expect(diet.totals.default).toEqual({
      carb: 61,
      prot: 56,
      fat: 13,
      kcal: 585
    })
    expect(diet.totals.min.kcal).toBeLessThan(diet.totals.default.kcal)
    expect(diet.totals.max).toEqual(diet.totals.default)
  })

  it('serializa datas em ISO e inclui a fórmula', () => {
    expect(diet.updatedAt).toBe('2026-11-20T12:00:00.000Z')
    expect(diet.formula).toMatch(/kcal/)
    expect(JSON.parse(JSON.stringify(diet))).toEqual(diet)
  })

  it('food: source base/user, kcalRef e unidades', () => {
    const f = serializeFood(foodFixture)
    expect(f.source).toBe('base')
    expect(f.kcalRef).toBe(Math.round(32 * 4 + 2.5 * 9))
    expect(f.units).toEqual([
      { id: 'un_g_food_frango', un: 'g', unitMultiplier: 0.01 },
      { id: 'un_file', un: 'filé', unitMultiplier: 1.2 }
    ])
    expect(serializeFood({ ...foodFixture, userFood: true }).source).toBe(
      'user'
    )
  })
})
