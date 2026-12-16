'use client'
import React, { useContext, useMemo, useState } from 'react'
import Toggle from '@/components/ui/Toggle'
import { useMacroContext } from '@/app/context/useMacroContext'
import { useWeight } from '@/app/data/user/useWeight'
import Modal, { ModalContext } from '@/components/ui/Modal'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'
import {
  PRICES_LIST_MODAL,
  useFinanceContext
} from '@/app/context/useFinanceContext'
import { formatBRL } from '@/utils/finance'

export default function DietMacros() {
  const [currentMetric, setCurrentMetric] = useState<'g/KG' | 'g' | '% kcal'>(
    'g'
  )
  const { open } = useContext(ModalContext)
  const { totalMacros } = useMacroContext()
  const { data: wg } = useWeight()
  const weight = wg || 1
  const noWeight = !wg && currentMetric === 'g/KG'

  const openSetWeight = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation()
    open('my-weight-false')
  }

  const data = useMemo(() => {
    const totalKcal =
      totalMacros.carb * 4 + totalMacros.prot * 4 + totalMacros.fat * 9

    const setMacroPercent = (macro: number) => {
      return !isNaN(((macro * 4) / totalKcal) * 100)
        ? `${(((macro * 4) / totalKcal) * 100).toFixed(0)}%`
        : '0%'
    }

    const setMacroPerWeight = (macro: number) => {
      return parseFloat((macro / weight).toFixed(1))
    }

    return {
      'g/KG': {
        carb: setMacroPerWeight(totalMacros.carb),
        prot: setMacroPerWeight(totalMacros.prot),
        fat: setMacroPerWeight(totalMacros.fat)
      },
      g: {
        carb: totalMacros.carb,
        prot: totalMacros.prot,
        fat: totalMacros.fat
      },
      '% kcal': {
        carb: setMacroPercent(totalMacros.carb),
        prot: setMacroPercent(totalMacros.prot),
        fat: setMacroPercent(totalMacros.fat)
      },
      totalKcal: totalKcal
    }
  }, [totalMacros, weight])

  const animatedKcal = useAnimatedNumber(data.totalKcal)
  const finance = useFinanceContext()

  if (finance.enabled) {
    const { daily, weekly, monthly } = finance.totals
    const columns = [
      { emoji: '📅', label: 'Diário', value: daily },
      { emoji: '🗓️', label: 'Semanal', value: weekly },
      { emoji: '💰', label: 'Mensal', value: monthly }
    ]
    return (
      <div className='flex flex-col w-full p-4'>
        <div className='w-full h-fit py-8'>
          <div className='grid grid-cols-3 max-w-80 m-auto'>
            {columns.map((c, i) => (
              <div
                key={c.label}
                className={`flex flex-col align-middle text-center ${
                  i === 1 ? 'border-x-1 border-grey10' : ''
                }`}
              >
                <div className='text-2xl mb-1'>{c.emoji}</div>
                <div>{c.label}</div>
                <div className='text-xl text-darkgreen'>
                  {finance.pricesLoading ? '…' : formatBRL(c.value)}
                </div>
              </div>
            ))}
          </div>
          {finance.missingCount > 0 && !finance.pricesLoading && (
            <div className='text-center mt-4 text-sm'>
              <Modal.Open opens={PRICES_LIST_MODAL}>
                <button className='underline text-darkgreen'>
                  {finance.missingCount}{' '}
                  {finance.missingCount === 1
                    ? 'alimento sem preço'
                    : 'alimentos sem preço'}{' '}
                  — total parcial
                </button>
              </Modal.Open>
            </div>
          )}
        </div>
        <div className='flex items-center '>
          <div className='flex w-full bg-grey10 h-[1px]'></div>
          <div className='w-full flex justify-between flex-col text-center'>
            <div className='leading-[8px]'>Total</div>
            <div className='font-black text-4xl'>{animatedKcal}</div>
            <div className='leading-[8px]'>kcal</div>
          </div>
          <div className='flex w-full bg-grey10 h-[1px]'></div>
        </div>
      </div>
    )
  }

  return (
    <div className='flex flex-col w-full p-4'>
      <div className='flex w-full justify-between'>
        <div className='flex items-center w-fit mx-auto '>
          <Toggle
            options={['g/KG', 'g', '% kcal']}
            value={currentMetric}
            onChange={value =>
              setCurrentMetric(value as 'g/KG' | 'g' | '% kcal')
            }
            className='mt-2'
          />
        </div>
      </div>
      <div className='w-full h-fit py-8'>
        <div className='grid grid-cols-3 max-w-64 m-auto'>
          <div className='flex flex-col align-middle text-center'>
            <div className='text-2xl mb-1'>🍞</div>
            <div>Carboidrato</div>
            <div className='text-2xl text-darkgreen'>
              {data[currentMetric].carb}
            </div>
          </div>
          <div className='flex flex-col align-middle text-center'>
            <div className='text-2xl mb-1'>🥩</div>
            <div>Proteína</div>
            <div className='text-2xl text-darkgreen border-x-1 border-grey10 relative'>
              {data[currentMetric].prot}
              {noWeight ? (
                <div
                  onClick={e => openSetWeight(e)}
                  className='absolute pb-1 top-0 left-1/2 right-0 text-xl -translate-x-1/2 text-center w-max bg-white underline cursor-pointer underline-offset-2'
                >
                  Informe seu peso para visualizar
                </div>
              ) : (
                ''
              )}
            </div>
          </div>
          <div className='flex flex-col align-middle text-center'>
            <div className='text-2xl mb-1'>🥑</div>
            <div>Gordura</div>
            <div className='text-2xl text-darkgreen'>
              {data[currentMetric].fat}
            </div>
          </div>
        </div>
      </div>
      <div className='flex items-center '>
        <div className='flex w-full bg-grey10 h-[1px]'></div>

        <div className=' w-full flex justify-between flex-col text-center'>
          <div className='leading-[8px]'>Total</div>
          <div className='font-black text-4xl'>{animatedKcal}</div>
          <div className='leading-[8px]'>kcal</div>
        </div>
        <div className='flex w-full bg-grey10 h-[1px]'></div>
      </div>
    </div>
  )
}
