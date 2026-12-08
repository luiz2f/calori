'use client'
import clsx from 'clsx'
import { useRef, useState } from 'react'

const WIDTH = 88

/**
 * Linha que desliza para a esquerda e mostra "Apagar" atrás. Só assume o
 * gesto quando ele é claramente horizontal; a rolagem vertical é do navegador
 * (touch-action: pan-y) e o toque simples continua indo para os botões.
 */
export default function SwipeRow({
  open,
  onOpenChange,
  onDelete,
  label,
  className,
  children
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDelete: () => void
  label: string
  className?: string
  children: React.ReactNode
}) {
  const [drag, setDrag] = useState<number | null>(null)
  const gesture = useRef<{
    x: number
    y: number
    base: number
    offset: number
    axis: 'x' | 'y' | null
  } | null>(null)
  const swiped = useRef(false)
  const offset = drag ?? (open ? -WIDTH : 0)

  const end = (commit: boolean) => {
    const g = gesture.current
    gesture.current = null
    setDrag(null)
    if (commit && g?.axis === 'x') onOpenChange(g.offset < -WIDTH / 2)
  }

  return (
    <div className='relative overflow-hidden' data-testid='swipe-row'>
      {offset < 0 && (
        <button
          type='button'
          aria-label={label}
          onClick={onDelete}
          className='absolute inset-y-0 right-0 bg-[#e5484d] font-medium'
          style={{ width: Math.max(WIDTH, -offset) }}
        >
          Apagar
        </button>
      )}
      <div
        className={clsx('relative select-none', className)}
        style={{
          touchAction: 'pan-y',
          transform: offset ? `translateX(${offset}px)` : undefined,
          transition: drag === null ? 'transform .18s ease-out' : 'none'
        }}
        onPointerDown={e => {
          swiped.current = false
          if (e.button !== 0) return
          const base = open ? -WIDTH : 0
          gesture.current = {
            x: e.clientX,
            y: e.clientY,
            base,
            offset: base,
            axis: null
          }
        }}
        onPointerMove={e => {
          const g = gesture.current
          if (!g || g.axis === 'y') return
          const dx = e.clientX - g.x
          const dy = e.clientY - g.y
          if (!g.axis) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return
            g.axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y'
            if (g.axis === 'y') return
            swiped.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
          }
          g.offset = Math.min(0, Math.max(-WIDTH * 1.4, g.base + dx))
          setDrag(g.offset)
        }}
        onPointerUp={() => end(true)}
        onPointerCancel={() => end(false)}
        onClickCapture={e => {
          // o fim de um arrasto não é toque; com a linha aberta, tocar fecha
          if (!swiped.current && !open) return
          e.preventDefault()
          e.stopPropagation()
          if (!swiped.current) onOpenChange(false)
          swiped.current = false
        }}
      >
        {children}
      </div>
    </div>
  )
}
