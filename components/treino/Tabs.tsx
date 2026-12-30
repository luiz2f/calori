'use client'
import { useState } from 'react'
import {
  IoAdd,
  IoEllipsisHorizontal
} from 'react-icons/io5'
import {
  formatDuration,
  setCountOf,
  sortByDateDesc,
  volumeOf
} from '@/lib/treino/stats'
import { absGroups, planRoutines } from '@/lib/treino/abs'
import type { Routine, Workout } from '@/lib/treino/types'
import { formatDate, secondsOf } from './Details'
import type { Store } from './store'
import { RestAlarmSetting } from './RestAlarm'
import { WeightCard } from './WeightCard'
import { Btn, Sheet } from './ui'

const DAY = 86400000

export function RoutinesTab({
  store,
  onStart,
  onStartEmpty,
  onEdit,
  onNew,
  onNewAbs
}: {
  store: Store
  onStart: (r: Routine) => void
  onStartEmpty: () => void
  onEdit: (r: Routine) => void
  onNew: () => void
  onNewAbs: () => void
}) {
  const [menu, setMenu] = useState<Routine | null>(null)
  const { workouts } = store.state
  const routines = planRoutines(store.state.routines)
  const abs = absGroups(store.state.routines)
  const lastDone = (r: Routine) =>
    sortByDateDesc(workouts).find(
      w => w.routineId === r.id || w.title === r.name
    )

  const move = (r: Routine, delta: number) => {
    const list = [...routines]
    const i = list.findIndex(x => x.id === r.id)
    const j = i + delta
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    store.dispatch(
      ...list
        .map((x, position) => ({ ...x, position }))
        .filter((x, k) => routines[k]?.id !== x.id)
        .map(data => ({ op: 'putRoutine' as const, data }))
    )
  }

  return (
    <div className='space-y-3 p-4'>
      <Btn className='w-full' onClick={onStartEmpty}>
        <IoAdd /> Começar treino vazio
      </Btn>
      <div className='flex items-center justify-between pt-2'>
        <h2 className='text-lg font-bold'>Rotinas ({routines.length})</h2>
        <button type='button' onClick={onNew} className='p-2 text-[#3d8bf7]'>
          Nova rotina
        </button>
      </div>
      {routines.map(r => {
        const last = lastDone(r)
        return (
          <article key={r.id} className='rounded-2xl bg-[#1c1c1e] p-4'>
            <div className='flex items-center justify-between'>
              <h3 className='text-lg font-bold'>{r.name}</h3>
              <button
                type='button'
                aria-label={`Opções da rotina ${r.name}`}
                onClick={() => setMenu(r)}
                className='p-2 text-xl'
              >
                <IoEllipsisHorizontal />
              </button>
            </div>
            <p className='line-clamp-2 text-[#8e8e93]'>
              {r.exercises.map(e => e.name).join(', ') || 'Sem exercícios'}
            </p>
            {last && (
              <p className='mt-1 text-sm text-[#6d6d72]'>
                Última vez: {formatDate(last.startedAt)}
              </p>
            )}
            <Btn
              tone='blue'
              className='mt-3 w-full'
              onClick={() => onStart(r)}
            >
              Iniciar {r.name}
            </Btn>
          </article>
        )
      })}
      {!routines.length && (
        <p className='py-6 text-center text-[#8e8e93]'>
          Nenhuma rotina ainda.
        </p>
      )}
      <div className='flex items-center justify-between pt-4'>
        <h2 className='text-lg font-bold'>Grupos de abdômen</h2>
        <button
          type='button'
          onClick={onNewAbs}
          className='p-2 text-[#3d8bf7]'
        >
          Novo grupo
        </button>
      </div>
      {abs.provisional && !!abs.groups.length && (
        <p className='text-sm text-[#8e8e93]'>
          Provisórios, copiados da sua ficha. Transforme em grupos para editar.
        </p>
      )}
      {abs.groups.map(g => (
        <button
          key={g.id}
          type='button'
          disabled={abs.provisional}
          onClick={() => onEdit(g)}
          className='block w-full rounded-2xl bg-[#1c1c1e] p-4 text-left'
        >
          <span className='block font-bold'>{g.name}</span>
          <span className='block text-[#8e8e93]'>
            {g.exercises
              .map(e => `${e.sets.length}× ${e.name}`)
              .join(', ') || 'Sem exercícios'}
          </span>
        </button>
      ))}
      {abs.provisional && !!abs.groups.length && (
        <Btn
          className='w-full'
          onClick={() =>
            store.dispatch(
              ...abs.groups.map(data => ({
                op: 'putRoutine' as const,
                data
              }))
            )
          }
        >
          Transformar em grupos editáveis
        </Btn>
      )}
      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          {(
            [
              ['Editar', () => onEdit(menu)],
              ['Mover para cima', () => move(menu, -1)],
              ['Mover para baixo', () => move(menu, 1)]
            ] as const
          ).map(([label, action]) => (
            <Btn
              key={label}
              onClick={() => {
                setMenu(null)
                action()
              }}
            >
              {label}
            </Btn>
          ))}
        </Sheet>
      )}
    </div>
  )
}

export function HistoryTab({
  workouts,
  onOpen
}: {
  workouts: Workout[]
  onOpen: (w: Workout) => void
}) {
  const [limit, setLimit] = useState(30)
  return (
    <div className='space-y-3 p-4'>
      {workouts.slice(0, limit).map(w => (
        <button
          key={w.id}
          type='button'
          onClick={() => onOpen(w)}
          className='block w-full rounded-2xl bg-[#1c1c1e] p-4 text-left active:opacity-60'
        >
          <span className='flex justify-between gap-2'>
            <strong className='text-lg'>{w.title}</strong>
            <span className='shrink-0 text-sm text-[#8e8e93]'>
              {formatDate(w.startedAt)}
            </span>
          </span>
          <span className='block text-sm text-[#8e8e93]'>
            {formatDuration(secondsOf(w))} · {volumeOf(w.exercises)} kg ·{' '}
            {setCountOf(w.exercises)} séries
          </span>
          <span className='mt-2 block'>
            {w.exercises.slice(0, 4).map(e => (
              <span key={e.uid} className='block truncate'>
                {e.sets.length} × {e.name}
              </span>
            ))}
            {w.exercises.length > 4 && (
              <span className='text-[#8e8e93]'>
                +{w.exercises.length - 4} exercícios
              </span>
            )}
          </span>
        </button>
      ))}
      {!workouts.length && (
        <p className='py-6 text-center text-[#8e8e93]'>Nenhum treino ainda.</p>
      )}
      {workouts.length > limit && (
        <Btn className='w-full' onClick={() => setLimit(limit + 50)}>
          Mostrar mais
        </Btn>
      )}
    </div>
  )
}

export function ProfileTab({
  store,
  onLogout
}: {
  store: Store
  onLogout: () => void
}) {
  const { workouts } = store.state
  const now = Date.now()
  const week = workouts.filter(
    w => now - new Date(w.startedAt).getTime() < 7 * DAY
  )
  const byMuscle = new Map<string, number>()
  for (const w of week) {
    for (const e of w.exercises) {
      if (e.muscle === 'Cardio') continue
      const n = e.sets.filter(s => s.type !== 'warmup').length
      byMuscle.set(e.muscle, (byMuscle.get(e.muscle) ?? 0) + n)
    }
  }
  const rows = [...byMuscle].sort((a, b) => b[1] - a[1])
  const top = rows[0]?.[1] ?? 1

  const exportData = async () => {
    const file = new File(
      [JSON.stringify(store.state)],
      'treinos.json',
      { type: 'application/json' }
    )
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {})
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = file.name
    a.click()
  }

  return (
    <div className='space-y-4 p-4'>
      <div className='grid grid-cols-3 gap-2 text-center'>
        {[
          ['Treinos', workouts.length],
          ['Últimos 7 dias', week.length],
          [
            'Últimos 28 dias',
            workouts.filter(
              w => now - new Date(w.startedAt).getTime() < 28 * DAY
            ).length
          ]
        ].map(([label, value]) => (
          <div key={label} className='rounded-2xl bg-[#1c1c1e] p-3'>
            <p className='text-2xl font-bold'>{value}</p>
            <p className='text-xs text-[#8e8e93]'>{label}</p>
          </div>
        ))}
      </div>
      <WeightCard store={store} />
      <section className='rounded-2xl bg-[#1c1c1e] p-4'>
        <h2 className='mb-2 font-bold'>Séries por músculo (7 dias)</h2>
        {rows.map(([muscle, n]) => (
          <div key={muscle} className='mb-2 flex items-center gap-2'>
            <span className='w-28 shrink-0 text-sm'>{muscle}</span>
            <span
              className='h-3 rounded bg-[#3d8bf7]'
              style={{ width: `${(n / top) * 55}%` }}
            />
            <span className='text-sm text-[#8e8e93]'>{n}</span>
          </div>
        ))}
        {!rows.length && (
          <p className='text-[#8e8e93]'>Sem treino nos últimos 7 dias.</p>
        )}
        <p className='mt-2 text-xs text-[#6d6d72]'>
          Conta só o músculo principal do exercício.
        </p>
      </section>
      <RestAlarmSetting />
      <Btn className='w-full' onClick={() => store.refresh()}>
        Sincronizar agora
      </Btn>
      <Btn className='w-full' onClick={exportData}>
        Exportar meus treinos
      </Btn>
      <a
        href='/diets'
        className='flex min-h-11 items-center justify-center rounded-xl bg-[#1c1c1e]'
      >
        Abrir o Calori (dieta)
      </a>
      <Btn tone='danger' className='w-full' onClick={onLogout}>
        Sair da conta
      </Btn>
    </div>
  )
}
