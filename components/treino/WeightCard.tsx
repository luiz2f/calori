'use client'
import { useState } from 'react'
import { IoScaleOutline } from 'react-icons/io5'
import {
  dailyMeans,
  dayOf,
  MAX_KG,
  MIN_KG,
  summarize,
  TZ
} from '@/lib/peso/rules'
import type { WeightEntry } from '@/lib/treino/types'
import Keypad, { typeKey, type KeypadKey } from './Keypad'
import { uid, type Store } from './store'
import SwipeRow from './SwipeRow'
import { Btn } from './ui'

const kgText = (n: number) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const when = (iso: string) => {
  const day = dayOf(iso)
  const time = new Date(iso).toLocaleTimeString('pt-BR', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit'
  })
  if (day === dayOf(new Date())) return `hoje ${time}`
  if (day === dayOf(new Date(Date.now() - 86_400_000))) return `ontem ${time}`
  const [, m, d] = day.split('-')
  return `${d}/${m} ${time}`
}

const SOURCE: Record<string, string> = {
  scale: 'balança',
  app: 'manual',
  calori: 'Calori'
}

/** Linha dos dias com pesagem nos últimos 60 dias (média de cada dia). */
function Chart({ entries }: { entries: WeightEntry[] }) {
  const from = dayOf(new Date(Date.now() - 59 * 86_400_000))
  const days = dailyMeans(entries).filter(d => d.date >= from)
  if (days.length < 2) return null
  const kgs = days.map(d => d.kg)
  const lo = Math.min(...kgs)
  const hi = Math.max(...kgs)
  const span = Math.max(hi - lo, 1)
  const t0 = Date.parse(`${days[0].date}T12:00:00Z`)
  const t1 = Date.parse(`${days[days.length - 1].date}T12:00:00Z`)
  const x = (date: string) =>
    t1 === t0 ? 0 : ((Date.parse(`${date}T12:00:00Z`) - t0) / (t1 - t0)) * 300
  const y = (kg: number) => 6 + (1 - (kg - lo) / span) * 58
  const path = days.map(d => `${x(d.date).toFixed(1)},${y(d.kg).toFixed(1)}`)
  return (
    <div className='mt-3'>
      <svg
        viewBox='0 0 300 70'
        className='h-20 w-full'
        role='img'
        aria-label='Peso nos últimos 60 dias'
      >
        <polyline
          points={path.join(' ')}
          fill='none'
          stroke='#3d8bf7'
          strokeWidth='2'
          strokeLinejoin='round'
          vectorEffect='non-scaling-stroke'
        />
        {days.map(d => (
          <circle key={d.date} cx={x(d.date)} cy={y(d.kg)} r='2.2' fill='#3d8bf7' />
        ))}
      </svg>
      <p className='flex justify-between text-xs text-[#8e8e93]'>
        <span>{kgText(lo)} kg</span>
        <span>60 dias</span>
        <span>{kgText(hi)} kg</span>
      </p>
    </div>
  )
}

function AddWeight({
  initial,
  onSave,
  onClose
}: {
  initial: number | null
  onSave: (kg: number) => void
  onClose: () => void
}) {
  const [text, setText] = useState(
    initial ? initial.toFixed(1).replace('.', ',') : ''
  )
  const [fresh, setFresh] = useState(true)
  const kg = Number(text.replace(',', '.'))
  const valid = Number.isFinite(kg) && kg >= MIN_KG && kg <= MAX_KG

  const onKey = (key: KeypadKey) => {
    if (key === 'hide') return onClose()
    if (key === 'ok') {
      if (valid) onSave(Math.round(kg * 10) / 10)
      return
    }
    setText(typeKey(text, key, fresh, true))
    setFresh(false)
  }

  return (
    <div
      className='fixed inset-0 z-50 flex flex-col justify-end bg-black/70'
      onClick={onClose}
    >
      <div
        role='dialog'
        aria-label='Registrar peso'
        className='mx-auto w-full max-w-lg'
        onClick={e => e.stopPropagation()}
      >
        <div className='rounded-t-3xl bg-[#141416] p-4 pb-2 text-center'>
          <h2 className='font-bold'>Registrar peso</h2>
          <p
            data-testid='weight-input'
            className='my-3 text-5xl font-bold tabular-nums'
          >
            {text || '0'} <span className='text-2xl text-[#8e8e93]'>kg</span>
          </p>
          <p className='text-xs text-[#8e8e93]'>
            Manual vale sempre, mesmo longe do peso recente.
          </p>
        </div>
        <Keypad decimal onKey={onKey} />
      </div>
    </div>
  )
}

export function WeightCard({ store }: { store: Store }) {
  const weights = store.state.weights
  const [adding, setAdding] = useState(false)
  const [limit, setLimit] = useState(5)
  const [swiped, setSwiped] = useState<string | null>(null)
  const s = summarize(weights)

  return (
    <section className='rounded-2xl bg-[#1c1c1e] p-4' data-testid='weight-card'>
      <div className='mb-2 flex items-center justify-between gap-2'>
        <h2 className='flex items-center gap-2 font-bold'>
          <IoScaleOutline /> Peso
        </h2>
        <button
          type='button'
          onClick={() => setAdding(true)}
          className='min-h-9 rounded-full bg-[#2c2c2e] px-4 text-sm font-medium active:opacity-60'
        >
          Registrar
        </button>
      </div>

      {s.latest ? (
        <>
          <p className='text-4xl font-bold tabular-nums'>
            {kgText(s.latest.kg)} <span className='text-lg text-[#8e8e93]'>kg</span>
          </p>
          <p className='text-sm text-[#8e8e93]'>
            {when(s.latest.at)} · {SOURCE[s.latest.source] ?? s.latest.source}
          </p>
          {s.avg7 != null && (
            <p className='mt-1 text-sm'>
              Média 7 dias: <strong>{kgText(s.avg7)} kg</strong>
              {s.deltaKg != null && (
                <span className='text-[#8e8e93]'>
                  {' '}
                  ({s.deltaKg > 0 ? '+' : s.deltaKg < 0 ? '−' : ''}
                  {kgText(Math.abs(s.deltaKg))} vs semana anterior)
                </span>
              )}
            </p>
          )}
          <Chart entries={weights} />
          <div className='mt-3 divide-y divide-[#2c2c2e]'>
            {weights.slice(0, limit).map(w => (
              <SwipeRow
                key={w.id}
                label={`Apagar pesagem de ${kgText(w.kg)} kg`}
                open={swiped === w.id}
                onOpenChange={o => setSwiped(o ? w.id : null)}
                onDelete={() => {
                  setSwiped(null)
                  store.dispatch({ op: 'deleteWeight', id: w.id })
                }}
                className='flex items-center justify-between bg-[#1c1c1e] py-2'
              >
                <span className='tabular-nums'>{kgText(w.kg)} kg</span>
                <span className='text-sm text-[#8e8e93]'>
                  {when(w.at)} · {SOURCE[w.source] ?? w.source}
                </span>
              </SwipeRow>
            ))}
          </div>
          {weights.length > limit && (
            <Btn className='mt-2 w-full' onClick={() => setLimit(limit + 20)}>
              Mostrar mais
            </Btn>
          )}
        </>
      ) : (
        <p className='text-[#8e8e93]'>
          Sem pesagens. A balança envia sozinha; ou toque em Registrar.
        </p>
      )}

      {adding && (
        <AddWeight
          initial={s.latest?.kg ?? null}
          onClose={() => setAdding(false)}
          onSave={kg => {
            store.dispatch({
              op: 'putWeight',
              data: {
                id: uid(),
                kg,
                at: new Date().toISOString(),
                source: 'app'
              }
            })
            setAdding(false)
          }}
        />
      )}
    </section>
  )
}
