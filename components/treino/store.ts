'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { applyOps } from '@/lib/treino/stats'
import type { ExerciseEntry, Op, State } from '@/lib/treino/types'

/**
 * Funciona sem sinal: o aparelho guarda um espelho do servidor e uma fila de
 * alterações. A fila só esvazia quando o servidor confirma.
 */

export type Active = {
  /** id do treino que será salvo */
  id: string
  routineId: string | null
  title: string
  notes: string
  startedAt: string
  /** preenchido quando está editando um treino já salvo */
  endedAt?: string
  /** duração corrigida à mão num treino em andamento (para o cronômetro) */
  durationSecs?: number | null
  exercises: ExerciseEntry[]
  restEndsAt?: number | null
  restTotal?: number
  /** grupo de abdômen escolhido (null = nenhum) */
  absChoice?: string | null
}

export type SyncStatus = 'ok' | 'syncing' | 'offline' | 'auth' | 'error'

const EMPTY: State = { routines: [], workouts: [], exercises: [], weights: [] }

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 9)

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function useStore(userId: string) {
  const k = (name: string) => `treino:${userId}:${name}`
  const [server, setServer] = useState<State>(EMPTY)
  const [queue, setQueue] = useState<Op[]>([])
  const [active, setActiveState] = useState<Active | null>(null)
  const [ready, setReady] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [status, setStatus] = useState<SyncStatus>('ok')
  const queueRef = useRef<Op[]>([])
  const serverRef = useRef<State>(EMPTY)
  const activeRef = useRef<Active | null>(null)
  const busy = useRef(false)

  const saveQueue = (q: Op[]) => {
    queueRef.current = q
    setQueue(q)
    write(k('queue'), q)
  }

  const saveServer = (s: State) => {
    serverRef.current = s
    setServer(s)
    // sem espaço: guarda só os treinos recentes (o servidor tem tudo)
    if (!write(k('state'), s)) {
      write(k('state'), { ...s, workouts: s.workouts.slice(0, 100) })
    }
  }

  const flush = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      while (queueRef.current.length) {
        setStatus('syncing')
        const op = queueRef.current[0]
        const res = await fetch('/api/treino/ops', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, op })
        })
        if (res.status === 401) return setStatus('auth')
        if (!res.ok) return setStatus('error')
        saveServer(applyOps(serverRef.current, [op]))
        saveQueue(queueRef.current.slice(1))
      }
      setStatus('ok')
    } catch {
      setStatus('offline')
    } finally {
      busy.current = false
    }
  }, [userId])

  const refresh = useCallback(async () => {
    await flush()
    try {
      const res = await fetch('/api/treino/state', { cache: 'no-store' })
      if (res.status === 401) return setStatus('auth')
      if (!res.ok) return setStatus('error')
      const data = (await res.json()) as State & { userId: string }
      if (data.userId !== userId) return setStatus('auth')
      saveServer(applyOps(data, []))
      setLoaded(true)
    } catch {
      setStatus('offline')
    }
  }, [userId, flush])

  useEffect(() => {
    const cached = read<State | null>(k('state'), null)
    if (cached) {
      // espelho gravado antes de existir o peso não tem `weights`
      const mirror = { ...EMPTY, ...cached }
      serverRef.current = mirror
      setServer(mirror)
      setLoaded(true)
    }
    queueRef.current = read<Op[]>(k('queue'), [])
    setQueue(queueRef.current)
    activeRef.current = read<Active | null>(k('active'), null)
    setActiveState(activeRef.current)
    setReady(true)
    refresh()

    const onBack = () => {
      if (document.visibilityState === 'visible') flush()
    }
    window.addEventListener('online', onBack)
    document.addEventListener('visibilitychange', onBack)
    const timer = setInterval(() => queueRef.current.length && flush(), 30000)
    return () => {
      window.removeEventListener('online', onBack)
      document.removeEventListener('visibilitychange', onBack)
      clearInterval(timer)
    }
  }, [userId, refresh, flush])

  const dispatch = useCallback(
    (...ops: Op[]) => {
      saveQueue([...queueRef.current, ...ops])
      flush()
    },
    [flush]
  )

  const setActive = useCallback(
    (next: Active | null | ((prev: Active | null) => Active | null)) => {
      // grava na hora, não só no próximo render: o iOS pode matar o app
      // logo depois de a tela apagar
      const value =
        typeof next === 'function' ? next(activeRef.current) : next
      activeRef.current = value
      write(k('active'), value)
      setActiveState(value)
    },
    [userId]
  )

  return {
    state: applyOps(server, queue),
    pending: queue.length,
    active,
    setActive,
    dispatch,
    refresh,
    status,
    ready,
    loaded
  }
}

export type Store = ReturnType<typeof useStore>
