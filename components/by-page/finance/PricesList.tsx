'use client'

import { useMemo, useState } from 'react'
import Button from '@/components/ui/Button'
import Spinner from '@/components/ui/Spinner'
import { IoClose, IoSearchSharp } from 'react-icons/io5'
import { useFoods } from '@/app/data/foods/useFoods'
import { useFinanceContext } from '@/app/context/useFinanceContext'
import { formatBRL, pricePerReference } from '@/utils/finance'

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/** Lista para ver e atualizar preços: primeiro o que falta na dieta, depois o resto. */
export default function PricesList({
  onCloseModal
}: {
  onCloseModal?: () => void
}) {
  const { prices, dayFoods, editPrice, unities, pricesLoading } =
    useFinanceContext()
  const { data: foods } = useFoods()
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)

  const rows = useMemo(() => {
    const inDiet = new Set(dayFoods.map(f => f.id))
    const q = normalize(search)
    return (foods ?? [])
      .filter(f => {
        if (q) return normalize(f.name).includes(q)
        return showAll || inDiet.has(f.id) || prices.has(f.id)
      })
      .map(f => ({
        food: f,
        price: prices.get(f.id),
        inDiet: inDiet.has(f.id)
      }))
      .sort((a, b) => {
        // sem preço na dieta primeiro; depois alimentos da dieta; depois por nome
        const rank = (r: typeof a) => (r.inDiet ? (r.price ? 1 : 0) : 2)
        return rank(a) - rank(b) || a.food.name.localeCompare(b.food.name)
      })
  }, [foods, prices, dayFoods, search, showAll])

  return (
    <div className='relative'>
      <div className='font-bold text-xl mb-8 text-center'>Preços</div>
      <div className='relative w-full mb-4'>
        <input
          placeholder='Pesquisar Alimento'
          value={search}
          onChange={e => setSearch(e.target.value)}
          className='p-2 w-full border-1 rounded-lg border-grey-50'
        />
        <div className='absolute top-0 right-0 p-3 text-grey50 leading-3'>
          {search ? (
            <button
              type='button'
              onClick={() => setSearch('')}
              className='p-0 m-0 bg-transparent border-none'
            >
              <IoClose />
            </button>
          ) : (
            <IoSearchSharp />
          )}
        </div>
      </div>

      {pricesLoading ? (
        <div className='my-8'>
          <Spinner />
        </div>
      ) : (
        <div className='flex flex-col gap-2 mb-4'>
          {rows.length ? (
            rows.map(({ food, price, inDiet }) => {
              const perRef = pricePerReference(price, unities)
              const unity = food.unities.find(u => u.id === price?.unityId)
              return (
                <button
                  key={food.id}
                  type='button'
                  onClick={() => editPrice(food.id)}
                  className='gap-2 flex items-center p-2 pl-3 justify-between rounded-lg border-grey10 border-1 text-left hover:bg-ulgrey'
                >
                  <div>
                    {food.name}
                    {inDiet && (
                      <span className='ml-2 text-xs text-darkgreen'>
                        na dieta
                      </span>
                    )}
                  </div>
                  {price && perRef != null ? (
                    <div className='text-right text-sm text-blacklight whitespace-nowrap'>
                      <strong>{formatBRL(price.price)}</strong> /{' '}
                      {price.quantity} {unity?.un.replace(/"/g, '')}
                    </div>
                  ) : (
                    <div className='text-darkgreen underline whitespace-nowrap'>
                      + preço
                    </div>
                  )}
                </button>
              )
            })
          ) : (
            <div className='text-center text-lightblack'>
              Nenhum alimento encontrado
            </div>
          )}
        </div>
      )}
      {!search && !showAll && (
        <button
          type='button'
          onClick={() => setShowAll(true)}
          className='text-darkgreen mb-6 flex mx-auto underline'
        >
          Mostrar todos os alimentos
        </button>
      )}
      <Button size='small' cw='lightred' onClick={() => onCloseModal?.()}>
        Fechar
      </Button>
    </div>
  )
}
