'use client'
import { withStartTime } from '@/lib/treino/session'
import { formatDuration } from '@/lib/treino/stats'
import type { Active } from './store'
import { Btn, inputClass, Sheet } from './ui'

/**
 * Corrige o horário do treino. Em andamento, mexer na duração congela o
 * cronômetro naquele valor; editando um treino salvo, muda o fim.
 */
export default function DurationSheet({
  startedAt,
  seconds,
  editing,
  fixed,
  onChange,
  onClose
}: {
  startedAt: string
  seconds: number
  editing: boolean
  fixed: boolean
  onChange: (p: Partial<Active>) => void
  onClose: () => void
}) {
  const start = new Date(startedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  const time = `${pad(start.getHours())}:${pad(start.getMinutes())}`
  const minutes = Math.round(seconds / 60)

  const setMinutes = (m: number) => {
    const secs = Math.max(1, m) * 60
    onChange(
      editing
        ? { endedAt: new Date(start.getTime() + secs * 1000).toISOString() }
        : { durationSecs: secs }
    )
  }

  const setStart = (value: string) => {
    if (!value) return
    const next = withStartTime(startedAt, value, editing ? null : Date.now())
    onChange(
      editing
        ? {
            startedAt: next,
            endedAt: new Date(Date.parse(next) + seconds * 1000).toISOString()
          }
        : { startedAt: next }
    )
  }

  return (
    <Sheet top title='Horário do treino' onClose={onClose}>
      <label className='flex items-center gap-3'>
        <span className='w-20 shrink-0 text-[#a0a0a5]'>Início</span>
        <input
          type='time'
          aria-label='Início'
          className={inputClass}
          value={time}
          onChange={e => setStart(e.target.value)}
        />
      </label>
      <p className='mt-2 text-center text-[#a0a0a5]'>Duração</p>
      <div className='flex items-center justify-between gap-2'>
        <Btn onClick={() => setMinutes(minutes - 5)}>-5</Btn>
        <span data-testid='duration' className='text-2xl font-bold'>
          {formatDuration(seconds)}
        </span>
        <Btn onClick={() => setMinutes(minutes + 5)}>+5</Btn>
      </div>
      <div className='grid grid-cols-4 gap-2'>
        {(
          [
            [45, '45min'],
            [60, '1h'],
            [75, '1h15'],
            [90, '1h30']
          ] as const
        ).map(([m, label]) => (
          <Btn key={m} className='!px-1' onClick={() => setMinutes(m)}>
            {label}
          </Btn>
        ))}
      </div>
      {fixed && !editing && (
        <Btn onClick={() => onChange({ durationSecs: null })}>
          Voltar a contar
        </Btn>
      )}
      <Btn tone='blue' onClick={onClose}>
        OK
      </Btn>
    </Sheet>
  )
}
