import {
  FoodPrice,
  itemCost,
  periodTotals,
  pricePerReference,
  sumCosts,
  UnityLookup
} from '@/utils/finance'

// Frango: macros por 100 g -> unitMultiplier de "g" = 0.01; "un" de 150 g = 1.5
const unities: UnityLookup = new Map([
  [
    'frango',
    new Map([
      ['g', 0.01],
      ['un', 1 / 66.6667]
    ])
  ]
])
// R$ 30 por 1000 g
const price: FoodPrice = {
  foodId: 'frango',
  unityId: 'g',
  price: 30,
  quantity: 1000
}
const prices = new Map([['frango', price]])
const item = (quantity: number, unitMultiplier = 0.01, foodId = 'frango') => ({
  foodId,
  quantity,
  unity: { unitMultiplier }
})

describe('finance', () => {
  it('converte o preço para a unidade de referência', () => {
    // 1000 g * 0.01 = 10 referências -> R$ 3 cada (R$ 3 por 100 g)
    expect(pricePerReference(price, unities)).toBeCloseTo(3)
  })

  it('custa 200 g de frango a R$ 6', () => {
    expect(itemCost(item(200), prices, unities)).toBeCloseTo(6)
  })

  it('devolve null sem preço ou com unidade desconhecida', () => {
    expect(itemCost(item(100, 0.01, 'arroz'), prices, unities)).toBeNull()
    expect(
      pricePerReference({ ...price, unityId: 'sumiu' }, unities)
    ).toBeNull()
    expect(pricePerReference({ ...price, quantity: 0 }, unities)).toBeNull()
  })

  it('soma só o que tem preço e lista o que falta', () => {
    const { total, missing } = sumCosts(
      [item(100), item(100, 0.01, 'arroz'), item(100, 0.01, 'arroz')],
      prices,
      unities
    )
    expect(total).toBeCloseTo(3)
    expect([...missing]).toEqual(['arroz'])
  })

  it('semana = 7 dias, mês = 30 dias', () => {
    expect(periodTotals(10)).toEqual({ daily: 10, weekly: 70, monthly: 300 })
  })
})
