'use client'

import { useContext, useEffect, useMemo, useState } from 'react'
import Button from '@/components/ui/Button'
import { ModalContext } from '@/components/ui/Modal'
import Spinner from '@/components/ui/Spinner'
import { useFoods } from '@/app/data/foods/useFoods'
import {
  useDeleteFoodPrice,
  useSetFoodPrice
} from '@/app/data/prices/useFoodPrices'
import {
  PRICE_MODAL,
  useFinanceContext
} from '@/app/context/useFinanceContext'
import { formatBRL, pricePerReference } from '@/utils/finance'

const toNumber = (v: string) => parseFloat(v.replace(',', '.'))
const inputClass =
  'font-medium p-2 w-full border-1 text-darkgreen text-center rounded-lg border-grey-50'

/** Cadastra/atualiza o preço do alimento escolhido em `priceTargetId`. */
export default function PriceForm() {
  const { close } = useContext(ModalContext)
  const { priceTargetId, prices, unities } = useFinanceContext()
  const { data: foods } = useFoods()
  const food = foods?.find(f => f.id === priceTargetId)
  const current = priceTargetId ? prices.get(priceTargetId) : undefined

  const { setPrice, isSaving, isError, reset } = useSetFoodPrice()
  const { deletePrice, isDeleting } = useDeleteFoodPrice()

  const [price, setPriceText] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unityId, setUnityId] = useState('')
  const [submitted, setSubmitted] = useState(false)

  // Preenche com o preço atual (ou um padrão sensato: 1000 de g/ml, 1 do resto).
  useEffect(() => {
    if (!food) return
    const unity =
      food.unities.find(u => u.id === current?.unityId) ?? food.unities[0]
    setUnityId(unity?.id ?? '')
    setPriceText(current ? String(current.price) : '')
    setQuantity(
      current
        ? String(current.quantity)
        : /^(g|ml)$/i.test(unity?.un ?? '')
          ? '1000'
          : '1'
    )
    setSubmitted(false)
    reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [food?.id])

  const priceN = toNumber(price)
  const qtyN = toNumber(quantity)
  const valid =
    Number.isFinite(priceN) &&
    priceN >= 0 &&
    Number.isFinite(qtyN) &&
    qtyN > 0 &&
    !!unityId

  const handleClose = () => close(PRICE_MODAL)

  useEffect(() => {
    if (submitted && !isSaving && !isError) handleClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted, isSaving, isError])

  const unitLabel = useMemo(
    () => food?.unities.find(u => u.id === unityId)?.un ?? '',
    [food, unityId]
  )

  // Prévia: quanto fica 100 g (ou 1 unidade) para conferir se digitou certo.
  const preview = useMemo(() => {
    if (!food || !valid) return null
    const perRef = pricePerReference(
      { foodId: food.id, unityId, price: priceN, quantity: qtyN },
      unities
    )
    return perRef == null ? null : perRef
  }, [food, valid, unityId, priceN, qtyN, unities])

  if (!food) {
    return <div className='text-center my-8'>Alimento não encontrado</div>
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!valid || isSaving) return
    setSubmitted(true)
    setPrice({ foodId: food.id, unityId, price: priceN, quantity: qtyN })
  }

  const handleRemove = () => {
    deletePrice(food.id, { onSuccess: handleClose })
  }

  const busy = isSaving || isDeleting
  return (
    <form className='relative' onSubmit={handleSubmit}>
      <div className='font-bold text-xl mb-1 text-center'>Preço</div>
      <div className='text-center text-darkgreen mb-8'>{food.name}</div>

      <div className='mb-2 text-grey50 text-sm'>Quanto você paga</div>
      <div className='flex gap-2 items-center mb-4'>
        <span className='text-darkgreen font-medium'>R$</span>
        <input
          autoFocus
          inputMode='decimal'
          placeholder='0,00'
          disabled={busy}
          value={price}
          onChange={e => setPriceText(e.target.value)}
          className={inputClass}
          aria-label='Preço em reais'
        />
      </div>
      <div className='mb-2 text-grey50 text-sm'>por</div>
      <div className='flex gap-2 mb-4'>
        <input
          inputMode='decimal'
          disabled={busy}
          value={quantity}
          onChange={e => setQuantity(e.target.value)}
          className={inputClass}
          aria-label='Quantidade'
        />
        {food.unities.length > 1 ? (
          <select
            disabled={busy}
            value={unityId}
            onChange={e => setUnityId(e.target.value)}
            className={inputClass}
            aria-label='Unidade'
          >
            {food.unities.map(u => (
              <option key={u.id} value={u.id}>
                {u.un.replace(/"/g, '')}
              </option>
            ))}
          </select>
        ) : (
          <div className={`${inputClass} flex items-center justify-center`}>
            {unitLabel.replace(/"/g, '')}
          </div>
        )}
      </div>

      <div className='mb-6 text-sm text-blacklight min-h-5'>
        {preview != null && (
          <>
            Equivale a <strong>{formatBRL(preview)}</strong> por unidade de
            referência do alimento
          </>
        )}
        {isError && (
          <div className='text-darkred'>Não foi possível salvar o preço.</div>
        )}
      </div>

      <div className='flex gap-4 px-1'>
        <Button size='small' cw='lightred' onClick={handleClose}>
          Cancelar
        </Button>
        <Button size='small' type='submit' disabled={!valid || busy}>
          Salvar
        </Button>
      </div>
      {current && (
        <button
          type='button'
          disabled={busy}
          onClick={handleRemove}
          className='mt-4 mx-auto flex underline text-darkred text-sm'
        >
          Remover preço
        </button>
      )}
      {busy && (
        <div className='absolute inset-0 flex justify-center items-center bg-white bg-opacity-80'>
          <Spinner />
        </div>
      )}
    </form>
  )
}
