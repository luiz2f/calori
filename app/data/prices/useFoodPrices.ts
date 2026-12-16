'use client'
import {
  deleteFoodPrice as deleteFoodPriceAPI,
  getFoodPrices,
  setFoodPrice as setFoodPriceAPI
} from '@/actions/prices'
import type { FoodPrice } from '@/utils/finance'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

const KEY = ['foodPrices']

export function useFoodPrices(enabled = true) {
  const { data, isLoading } = useQuery<FoodPrice[]>({
    queryKey: KEY,
    queryFn: getFoodPrices,
    enabled
  })
  return { data, isLoading }
}

export function useSetFoodPrice() {
  const queryClient = useQueryClient()
  const { mutate, isPending, isError, reset } = useMutation({
    mutationFn: setFoodPriceAPI,
    onSuccess: saved => {
      queryClient.setQueryData<FoodPrice[]>(KEY, old => [
        ...(old ?? []).filter(p => p.foodId !== saved.foodId),
        saved
      ])
    },
    onError: error => console.error('useSetFoodPrice', error)
  })
  return { setPrice: mutate, isSaving: isPending, isError, reset }
}

export function useDeleteFoodPrice() {
  const queryClient = useQueryClient()
  const { mutate, isPending } = useMutation({
    mutationFn: deleteFoodPriceAPI,
    onSuccess: foodId => {
      queryClient.setQueryData<FoodPrice[]>(KEY, old =>
        (old ?? []).filter(p => p.foodId !== foodId)
      )
    },
    onError: error => console.error('useDeleteFoodPrice', error)
  })
  return { deletePrice: mutate, isDeleting: isPending }
}
