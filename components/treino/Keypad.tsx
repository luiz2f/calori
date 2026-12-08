'use client'
import clsx from 'clsx'
import {
  IoBackspaceOutline,
  IoCheckmark,
  IoChevronDown
} from 'react-icons/io5'

/**
 * Teclado numérico próprio: os campos de kg/reps nunca são <input>, então o
 * teclado do sistema não abre e não existe zoom.
 */
export type KeypadKey =
  | { digit: string }
  | 'back'
  | 'hide'
  | 'plus'
  | 'minus'
  | 'ok'

export const MAX_LEN = 6

/** Próximo texto do campo. `fresh` = acabou de focar, a 1ª tecla substitui. */
export function typeKey(
  text: string,
  key: KeypadKey,
  fresh: boolean,
  decimal: boolean
): string {
  if (key === 'back') return fresh ? '' : text.slice(0, -1)
  if (key === 'plus' || key === 'minus') {
    const n = Number(text.replace(',', '.')) || 0
    const next = Math.max(0, n + (key === 'plus' ? 1 : -1))
    return String(Math.round(next * 100) / 100).replace('.', ',')
  }
  if (typeof key !== 'object') return text
  const base = fresh ? '' : text
  if (key.digit === ',') {
    if (!decimal || base.includes(',')) return text
    return (base || '0') + ','
  }
  if (base.length >= MAX_LEN) return base
  return base === '0' ? key.digit : base + key.digit
}

/* Fora do Keypad: definido dentro, cada render (o cronômetro roda a cada
   500 ms) recriava os botões e podia engolir um toque. */
function Key({
  onKey,
  k,
  label,
  className,
  aria
}: {
  onKey: (k: KeypadKey) => void
  k: KeypadKey
  label: React.ReactNode
  className?: string
  aria?: string
}) {
  return (
    <button
      type='button'
      aria-label={aria}
      onClick={() => onKey(k)}
      className={clsx(
        'flex h-12 items-center justify-center rounded-xl text-2xl active:brightness-150',
        className ?? 'bg-[#2c2c2e]'
      )}
    >
      {label}
    </button>
  )
}

export default function Keypad({
  decimal,
  onKey
}: {
  decimal: boolean
  onKey: (k: KeypadKey) => void
}) {
  const digit = (d: string) => (
    <Key onKey={onKey} k={{ digit: d }} label={d} />
  )
  const side = 'bg-[#1c1c1e]'

  return (
    <div
      data-testid='keypad'
      className='shrink-0 rounded-t-2xl bg-[#141416] p-2'
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.5rem)' }}
    >
      <div className='mx-auto grid max-w-lg grid-cols-4 gap-1.5'>
        {digit('1')}
        {digit('2')}
        {digit('3')}
        <Key
          onKey={onKey}
          k='hide'
          aria='Fechar teclado'
          className={side}
          label={<IoChevronDown />}
        />
        {digit('4')}
        {digit('5')}
        {digit('6')}
        <Key onKey={onKey} k='plus' aria='Somar 1' className={side} label='+' />
        {digit('7')}
        {digit('8')}
        {digit('9')}
        <Key onKey={onKey} k='minus' aria='Subtrair 1' className={side} label='−' />
        {decimal ? (
          <Key onKey={onKey} k={{ digit: ',' }} aria='Vírgula' className={side} label=',' />
        ) : (
          <span />
        )}
        {digit('0')}
        <Key
          onKey={onKey}
          k='back'
          aria='Apagar'
          className='bg-transparent'
          label={<IoBackspaceOutline />}
        />
        <Key
          onKey={onKey}
          k='ok'
          aria='OK'
          className='bg-[#62c466] text-white'
          label={<IoCheckmark />}
        />
      </div>
    </div>
  )
}
