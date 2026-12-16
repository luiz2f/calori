'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'
import type { MealItem } from '../(authenticated)/layout'
import { ModalContext } from '@/components/ui/Modal'
import { useFoods } from '@/app/data/foods/useFoods'
import { useFoodPrices } from '@/app/data/prices/useFoodPrices'
import {
  FoodPrice,
  UnityLookup,
  itemCost,
  periodTotals,
  sumCosts
} from '@/utils/finance'

const STORAGE_KEY = 'caloricalori:finance-mode'
export const PRICE_MODAL = 'edit-price'
export const PRICES_LIST_MODAL = 'my-prices'

type FinanceContextType = {
  enabled: boolean
  toggle: () => void
  prices: Map<string, FoodPrice>
  unities: UnityLookup
  pricesLoading: boolean
  /** Custo de um item da refeição (null = alimento sem preço). */
  costOf: (item: MealItem) => number | null
  /** Cada DietMeal informa os itens da variação selecionada. */
  setMealItems: (mealId: string, items: MealItem[] | undefined) => void
  /** Alimentos de todas as refeições selecionadas do dia, sem repetir. */
  dayFoods: { id: string; name: string }[]
  totals: { daily: number; weekly: number; monthly: number }
  missingCount: number
  /** Abre o modal para cadastrar/atualizar o preço de um alimento. */
  editPrice: (foodId: string) => void
  priceTargetId: string | null
}

const FinanceContext = createContext<FinanceContextType | null>(null)

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const { open } = useContext(ModalContext)
  const [enabled, setEnabled] = useState(false)
  const [mealItems, setMealItemsState] = useState<Record<string, MealItem[]>>(
    {}
  )
  const [priceTargetId, setPriceTargetId] = useState<string | null>(null)

  // localStorage só existe no browser: lê depois de hidratar.
  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(STORAGE_KEY) === '1')
    } catch {}
  }, [])

  const toggle = useCallback(() => {
    setEnabled(prev => {
      const next = !prev
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
      } catch {}
      return next
    })
  }, [])

  const { data: foods } = useFoods()
  const { data: priceList, isLoading } = useFoodPrices(enabled)

  const prices = useMemo(
    () => new Map((priceList ?? []).map(p => [p.foodId, p])),
    [priceList]
  )
  const unities = useMemo<UnityLookup>(
    () =>
      new Map(
        (foods ?? []).map(f => [
          f.id,
          new Map((f.unities ?? []).map(u => [u.id, u.unitMultiplier]))
        ])
      ),
    [foods]
  )

  const setMealItems = useCallback(
    (mealId: string, items: MealItem[] | undefined) => {
      setMealItemsState(prev => {
        if (!items?.length) {
          if (!(mealId in prev)) return prev
          const { [mealId]: _removed, ...rest } = prev
          return rest
        }
        if (prev[mealId] === items) return prev
        return { ...prev, [mealId]: items }
      })
    },
    []
  )

  const costOf = useCallback(
    (item: MealItem) => itemCost(item, prices, unities),
    [prices, unities]
  )

  const { totals, missingCount, dayFoods } = useMemo(() => {
    const all = Object.values(mealItems).flat()
    const { total, missing } = sumCosts(all, prices, unities)
    const seen = new Map<string, string>()
    all.forEach(i => seen.set(i.foodId, i.food?.name ?? ''))
    return {
      totals: periodTotals(total),
      missingCount: missing.size,
      dayFoods: [...seen].map(([id, name]) => ({ id, name }))
    }
  }, [mealItems, prices, unities])

  const editPrice = useCallback(
    (foodId: string) => {
      setPriceTargetId(foodId)
      open(PRICE_MODAL)
    },
    [open]
  )

  return (
    <FinanceContext.Provider
      value={{
        enabled,
        toggle,
        prices,
        unities,
        pricesLoading: enabled && isLoading,
        costOf,
        setMealItems,
        dayFoods,
        totals,
        missingCount,
        editPrice,
        priceTargetId
      }}
    >
      {children}
    </FinanceContext.Provider>
  )
}

export const useFinanceContext = () => {
  const context = useContext(FinanceContext)
  if (!context) {
    throw new Error('useFinanceContext must be used within a FinanceProvider')
  }
  return context
}
