'use client'
import React, { createContext, useContext, ReactNode } from 'react'
import { formatBRL } from '@/utils/finance'

const TableContext = createContext<{ columns: string } | undefined>(undefined)

export default function Table({
  columns,
  children
}: {
  columns: string
  children: ReactNode
}) {
  return (
    <TableContext.Provider value={{ columns }}>
      <div role='table' className='flex flex-col w-full p-2'>
        {children}
      </div>
    </TableContext.Provider>
  )
}

function Header({
  name,
  carbo,
  prot,
  fat,
  kcal,
  onClick
}: {
  name: string
  carbo: number
  prot: number
  fat: number
  kcal: number
  onClick?: () => void
}) {
  const context = useContext(TableContext)
  if (!context) {
    throw new Error('Header must be used within a Table')
  }

  const opacity =
    carbo + prot + fat === 0
      ? 'opacity-30 transition duration-fast'
      : ' transition duration-fast'

  const colStyle = `text-center font-normal align-bottom ${opacity}`

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    e.stopPropagation()
    e.preventDefault()
    if (!onClick) return
    onClick()
  }
  return (
    <div
      role='row'
      style={{ gridTemplateColumns: context.columns }}
      className='grid mt-4 pr-1 pb-[2px] text-darkgreen transition-all duration-fast'
    >
      <div
        className={`text-left align-bottom text-xl font-normal self-end ${
          onClick ? 'cursor-pointer' : ''
        }`}
        onClick={e => handleClick(e)}
      >
        {name}
      </div>
      <div className={colStyle}>
        <div className='grayscale contrast-150 text-xs opacity-50'>🍞</div>
        <div>{carbo}</div>
      </div>
      <div className={colStyle}>
        <div className='grayscale contrast-150 text-xs opacity-50'>🥩</div>
        <div>{prot}</div>
      </div>
      <div className={colStyle}>
        <div className='grayscale contrast-150 text-xs opacity-50'>🥑</div>
        <div>{fat}</div>
      </div>
      <div className={`text-right font-normal align-bottom ${opacity}`}>
        <div className='text-xs text-grey50'>kcal</div>
        <div>{kcal}</div>
      </div>
    </div>
  )
}

function Row({
  quantity,
  unit,
  name,
  carbo,
  prot,
  fat,
  kcal
}: {
  quantity: number
  unit: string
  name: string
  carbo: number
  prot: number
  fat: number
  kcal: number
}) {
  const context = useContext(TableContext)
  if (!context) {
    throw new Error('Row must be used within a Table')
  }
  const opacity =
    carbo + prot + fat === 0
      ? 'opacity-30 transition duration-fast'
      : ' transition duration-fast'

  return (
    <div
      role='row'
      style={{ gridTemplateColumns: context.columns }}
      className='grid border-b-1 items-center border-white text-sm pr-1 [&>div]:py-1 [&>div]:text-center [&>div]:text-blacklight last:text-right last:border-b-0 odd:bg-neutralgreen transition-all duration-fast'
    >
      <div role='cell' className='pl-2 !text-left !text-black'>
        <strong>
          {quantity} {unit}
        </strong>{' '}
        - {name}
      </div>
      <div role='cell' className={opacity}>
        {carbo}
      </div>
      <div role='cell' className={opacity}>
        {prot}
      </div>
      <div role='cell' className={opacity}>
        {fat}
      </div>
      <div role='cell' className={`!text-right ${opacity}`}>
        {kcal}
      </div>
    </div>
  )
}

function FinanceHeader({
  name,
  total,
  missing,
  onClick
}: {
  name: string
  total: number
  missing: boolean
  onClick?: () => void
}) {
  const context = useContext(TableContext)
  if (!context) {
    throw new Error('FinanceHeader must be used within a Table')
  }
  return (
    <div
      role='row'
      style={{ gridTemplateColumns: context.columns }}
      className='grid mt-4 pr-1 pb-[2px] text-darkgreen transition-all duration-fast'
    >
      <div
        className={`text-left align-bottom text-xl font-normal self-end ${
          onClick ? 'cursor-pointer' : ''
        }`}
        onClick={e => {
          e.stopPropagation()
          e.preventDefault()
          onClick?.()
        }}
      >
        {name}
      </div>
      <div
        className={`text-right font-normal align-bottom ${
          total === 0 ? 'opacity-30' : ''
        }`}
      >
        <div className='text-xs text-grey50'>
          {missing ? 'parcial' : 'total'}
        </div>
        <div>{formatBRL(total)}</div>
      </div>
    </div>
  )
}

function FinanceRow({
  quantity,
  unit,
  name,
  cost,
  onAddPrice
}: {
  quantity: number
  unit: string
  name: string
  cost: number | null
  onAddPrice: () => void
}) {
  const context = useContext(TableContext)
  if (!context) {
    throw new Error('FinanceRow must be used within a Table')
  }
  return (
    <div
      role='row'
      style={{ gridTemplateColumns: context.columns }}
      className='grid border-b-1 items-center border-white text-sm pr-1 [&>div]:py-1 [&>div]:text-blacklight last:border-b-0 odd:bg-neutralgreen transition-all duration-fast'
    >
      <div role='cell' className='pl-2 !text-left !text-black'>
        <strong>
          {quantity} {unit}
        </strong>{' '}
        - {name}
      </div>
      <div role='cell' className='text-right'>
        {cost == null ? (
          <button
            type='button'
            aria-label={`Cadastrar preço de ${name}`}
            onClick={e => {
              e.stopPropagation()
              onAddPrice()
            }}
            className='text-darkgreen font-bold px-2 underline'
          >
            +
          </button>
        ) : (
          <button
            type='button'
            aria-label={`Atualizar preço de ${name}`}
            onClick={e => {
              e.stopPropagation()
              onAddPrice()
            }}
          >
            {formatBRL(cost)}
          </button>
        )}
      </div>
    </div>
  )
}

function Body({ children }: { children: ReactNode }) {
  return (
    <div role='rowgroup' className='border-y-1 border-grey5'>
      {children}
    </div>
  )
}

function NoFood({ onClick }: { onClick: () => void }) {
  function handleClick(e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation()
    onClick()
  }

  return (
    <button
      onClick={e => handleClick(e)}
      role='contentinfo'
      className='pl-2 py-1 !text-left !text-black underline cursor-pointer'
    >
      + Adicionar alimentos
    </button>
  )
}

function Footer({ children }: { children?: ReactNode }) {
  return (
    <div
      role='contentinfo'
      className='bg-gray-100 p-4 text-center text-sm text-gray-500'
    >
      {children}
    </div>
  )
}

// Exportando subcomponentes
Table.Header = Header
Table.Row = Row
Table.FinanceHeader = FinanceHeader
Table.FinanceRow = FinanceRow
Table.Body = Body
Table.Footer = Footer
Table.NoFood = NoFood
