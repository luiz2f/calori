import type { DietRow, FoodWithUnitsRow } from '@/lib/coach-api/serialize'

// Dados fictícios (não são dados reais do usuário).
type F = DietRow['meals'][number]['mealList'][number]['mealListItems'][number]['food']
type U = DietRow['meals'][number]['mealList'][number]['mealListItems'][number]['unity']

const arroz: F = { id: 'food_arroz', name: 'Arroz Branco Cozido', carb: 28.1, protein: 2.5, fat: 0.2, satFat: 0.1, fiber: 1.6 }
const frango: F = { id: 'food_frango', name: 'Peito de Frango Grelhado', carb: 0, protein: 32, fat: 2.5, satFat: 0.7, fiber: 0 }
const ovo: F = { id: 'food_ovo', name: 'Ovo Cozido', carb: 0.6, protein: 13.3, fat: 9.5, satFat: 2.9, fiber: 0 }
const banana: F = { id: 'food_banana', name: 'Banana Prata', carb: 26, protein: 1.3, fat: 0.1, satFat: 0, fiber: 2 }

const g = (foodId: string): U => ({ id: `un_g_${foodId}`, foodId, un: 'g', unitMultiplier: 0.01 })
const un = (foodId: string, mult: number): U => ({ id: `un_un_${foodId}`, foodId, un: '"unidade"', unitMultiplier: mult })

const item = (id: string, mealListId: string, food: F, unity: U, quantity: number, index = 0) => ({
  id,
  foodId: food.id,
  unityId: unity.id,
  quantity,
  mealListId,
  index,
  food,
  unity
})

export const dietFixture: DietRow = {
  id: 'diet_1',
  name: 'Dieta Exemplo',
  index: 1,
  archived: false,
  createdAt: new Date('2026-11-01T10:00:00.000Z'),
  updatedAt: new Date('2026-11-20T12:00:00.000Z'),
  meals: [
    {
      id: 'meal_cafe',
      name: 'Café da manhã',
      time: '07:30',
      mealList: [
        {
          id: 'var_cafe_1',
          name: 'Ovos + Banana',
          index: 0,
          mealListItems: [
            item('it_1', 'var_cafe_1', ovo, un('food_ovo', 0.5), 2),
            item('it_2', 'var_cafe_1', banana, un('food_banana', 0.7), 1, 1)
          ]
        }
      ]
    },
    {
      id: 'meal_almoco',
      name: 'Almoço',
      time: '12:30',
      mealList: [
        {
          id: 'var_alm_1',
          name: 'Arroz + Frango',
          index: 0,
          mealListItems: [
            item('it_3', 'var_alm_1', arroz, g('food_arroz'), 150),
            item('it_4', 'var_alm_1', frango, g('food_frango'), 120, 1)
          ]
        },
        {
          id: 'var_alm_2',
          name: 'Só frango',
          index: 1,
          mealListItems: [item('it_5', 'var_alm_2', frango, g('food_frango'), 200)]
        }
      ]
    },
    { id: 'meal_vazia', name: 'Ceia', time: '22:00', mealList: [] }
  ]
}

export const foodFixture: FoodWithUnitsRow = {
  ...frango,
  userFood: false,
  unities: [
    { id: 'un_g_food_frango', un: 'g', unitMultiplier: 0.01 },
    { id: 'un_file', un: '"filé"', unitMultiplier: 1.2 }
  ]
}
