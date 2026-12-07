'use client'
import clsx from 'clsx'
import { createContext, useContext, useState } from 'react'
import { MUSCLE_COLORS } from '@/lib/treino/library'

/* Todo campo de texto usa pelo menos 16px: abaixo disso o iOS dá zoom no foco. */
export const inputClass =
  'w-full rounded-xl bg-[#1c1c1e] px-4 py-3 text-[16px] text-white outline-none placeholder:text-[#7d7d82] focus:ring-1 focus:ring-[#3d8bf7]'

export function Avatar({ name, muscle }: { name: string; muscle: string }) {
  const initials = name
    .replace(/\(.*?\)/g, '')
    .split(' ')
    .filter(w => w.length > 2)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase()
  return (
    <span
      aria-hidden
      className='flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white'
      style={{ background: MUSCLE_COLORS[muscle] ?? '#555' }}
    >
      {initials || name[0]}
    </span>
  )
}

export function Btn({
  tone = 'dark',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'dark' | 'blue' | 'danger'
}) {
  return (
    <button
      type='button'
      {...props}
      className={clsx(
        'flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-medium active:opacity-60 disabled:opacity-40',
        tone === 'blue' && 'bg-[#3d8bf7] text-white',
        tone === 'dark' && 'bg-[#1c1c1e] text-white',
        tone === 'danger' && 'bg-[#1c1c1e] text-[#e0604f]',
        className
      )}
    />
  )
}

export function Sheet({
  title,
  onClose,
  top,
  children
}: {
  title?: string
  onClose: () => void
  /** para folhas com campo de texto: no topo o teclado do iOS não empurra a tela */
  top?: boolean
  children: React.ReactNode
}) {
  return (
    <div
      className={clsx(
        'fixed inset-0 z-50 flex flex-col bg-black/70',
        top ? 'justify-start' : 'justify-end'
      )}
      onClick={onClose}
    >
      <div
        role='dialog'
        aria-label={title}
        className={clsx(
          'mx-auto w-full max-w-lg overflow-y-auto overscroll-contain bg-[#141416] p-4',
          top ? 'max-h-[80%] rounded-b-3xl' : 'max-h-[85%] rounded-t-3xl'
        )}
        style={
          top
            ? { paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }
            : { paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }
        }
        onClick={e => e.stopPropagation()}
      >
        {!top && (
          <div className='mx-auto mb-3 h-1 w-10 rounded-full bg-[#48484a]' />
        )}
        {title && <h2 className='mb-3 text-center font-bold'>{title}</h2>}
        <div className='flex flex-col gap-2'>{children}</div>
      </div>
    </div>
  )
}

type Confirm = {
  title: string
  text?: string
  yes: string
  danger?: boolean
  onYes: () => void
}

/* confirm() nativo trava o PWA em alguns iOS; usamos um próprio. */
const ConfirmContext = createContext<(c: Confirm) => void>(() => {})
export const useConfirm = () => useContext(ConfirmContext)

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [c, setC] = useState<Confirm | null>(null)
  return (
    <ConfirmContext.Provider value={setC}>
      {children}
      {c && (
        <Sheet title={c.title} onClose={() => setC(null)}>
          {c.text && (
            <p className='mb-2 text-center text-[#a0a0a5]'>{c.text}</p>
          )}
          <Btn
            tone={c.danger ? 'danger' : 'blue'}
            onClick={() => {
              setC(null)
              c.onYes()
            }}
          >
            {c.yes}
          </Btn>
          <Btn onClick={() => setC(null)}>Cancelar</Btn>
        </Sheet>
      )}
    </ConfirmContext.Provider>
  )
}

export function TopBar({
  title,
  left,
  right
}: {
  title: React.ReactNode
  left?: React.ReactNode
  right?: React.ReactNode
}) {
  return (
    <header
      className='shrink-0 border-b border-[#2c2c2e] bg-[#1c1c1e] px-3 pb-2'
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)' }}
    >
      <div className='grid min-h-11 grid-cols-[minmax(5.5rem,auto)_1fr_minmax(5.5rem,auto)] items-center gap-2'>
        <div className='flex justify-start'>{left}</div>
        <div className='truncate text-center font-bold'>{title}</div>
        <div className='flex justify-end gap-2'>{right}</div>
      </div>
    </header>
  )
}
