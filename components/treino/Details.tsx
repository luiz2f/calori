'use client'
import { IoChevronBack } from 'react-icons/io5'
import {
  e1rm,
  formatDuration,
  formatSet,
  historyOf,
  setCountOf,
  TZ,
  volumeOf
} from '@/lib/treino/stats'
import type { Workout } from '@/lib/treino/types'
import { Avatar, Btn, TopBar } from './ui'

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: TZ
  })

export const secondsOf = (w: Workout) =>
  (new Date(w.endedAt).getTime() - new Date(w.startedAt).getTime()) / 1000

const Back = ({ onClick }: { onClick: () => void }) => (
  <button
    type='button'
    aria-label='Voltar'
    onClick={onClick}
    className='p-2 text-2xl'
  >
    <IoChevronBack />
  </button>
)

export function WorkoutDetail({
  workout: w,
  onBack,
  onEdit,
  onRepeat,
  onSaveRoutine,
  onDelete,
  onHistory
}: {
  workout: Workout
  onBack: () => void
  onEdit: () => void
  onRepeat: () => void
  onSaveRoutine: () => void
  onDelete: () => void
  onHistory: (name: string) => void
}) {
  return (
    <div className='flex h-full flex-col'>
      <TopBar title={w.title} left={<Back onClick={onBack} />} />
      <div className='min-h-0 flex-1 space-y-5 overflow-y-auto p-4'>
        <div>
          <p className='text-[#8e8e93]'>{formatDate(w.startedAt)}</p>
          <p>
            {formatDuration(secondsOf(w))} · {volumeOf(w.exercises)} kg ·{' '}
            {setCountOf(w.exercises)} séries
          </p>
          {w.notes && <p className='mt-2 whitespace-pre-line'>{w.notes}</p>}
        </div>
        {w.exercises.map(e => (
          <section key={e.uid}>
            <button
              type='button'
              onClick={() => onHistory(e.name)}
              className='flex items-center gap-3 text-left font-bold text-[#3d8bf7]'
            >
              <Avatar name={e.name} muscle={e.muscle} />
              {e.name}
            </button>
            {e.sessionNote && (
              <p className='mt-1 whitespace-pre-line text-[#a0a0a5]'>
                {e.sessionNote}
              </p>
            )}
            <ol className='mt-2 space-y-1'>
              {e.sets.map((s, i) => (
                <li key={i} className='flex gap-4'>
                  <span className='w-6 text-center text-[#8e8e93]'>
                    {s.type === 'warmup' ? 'A' : i + 1}
                  </span>
                  <span>{formatSet(s, e.kind)}</span>
                  {s.rpe ? (
                    <span className='text-[#8e8e93]'>RPE {s.rpe}</span>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        ))}
        <div className='space-y-2 pb-4'>
          <Btn tone='blue' className='w-full' onClick={onRepeat}>
            Repetir treino
          </Btn>
          <Btn className='w-full' onClick={onEdit}>
            Editar
          </Btn>
          <Btn className='w-full' onClick={onSaveRoutine}>
            Salvar como rotina
          </Btn>
          <Btn tone='danger' className='w-full' onClick={onDelete}>
            Excluir treino
          </Btn>
        </div>
      </div>
    </div>
  )
}

function Chart({ points }: { points: number[] }) {
  if (points.length < 2) return null
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const path = points
    .map(
      (p, i) =>
        `${(i / (points.length - 1)) * 300},${95 - ((p - min) / span) * 90}`
    )
    .join(' ')
  return (
    <figure>
      <svg viewBox='0 0 300 100' className='w-full' role='img'>
        <title>Evolução do 1RM estimado</title>
        <polyline
          points={path}
          fill='none'
          stroke='#3d8bf7'
          strokeWidth='2'
          vectorEffect='non-scaling-stroke'
        />
      </svg>
      <figcaption className='flex justify-between text-sm text-[#8e8e93]'>
        <span>mín {min} kg</span>
        <span>1RM estimado</span>
        <span>máx {max} kg</span>
      </figcaption>
    </figure>
  )
}

export function ExerciseDetail({
  name,
  workouts,
  onBack
}: {
  name: string
  workouts: Workout[]
  onBack: () => void
}) {
  const history = historyOf(workouts, name)
  const kind =
    history[0]?.workout.exercises.find(e => e.name === name)?.kind ??
    'weight'
  const best = history
    .map(h =>
      Math.max(
        0,
        ...h.sets
          .filter(s => s.type !== 'warmup')
          .map(s => e1rm(s.kg, s.reps) ?? 0)
      )
    )
    .filter(Boolean)
  return (
    <div className='flex h-full flex-col'>
      <TopBar title={name} left={<Back onClick={onBack} />} />
      <div className='min-h-0 flex-1 space-y-4 overflow-y-auto p-4'>
        {kind === 'weight' && <Chart points={best.slice(0, 40).reverse()} />}
        {!history.length && (
          <p className='text-center text-[#8e8e93]'>Ainda sem histórico.</p>
        )}
        {history.slice(0, 60).map(h => (
          <section key={h.workout.id} className='rounded-xl bg-[#1c1c1e] p-3'>
            <p className='text-sm text-[#8e8e93]'>
              {h.workout.title} · {formatDate(h.workout.startedAt)}
            </p>
            {h.sets.map((s, i) => (
              <p key={i}>
                {s.type === 'warmup' ? 'aq. ' : ''}
                {formatSet(s, kind)}
                {s.rpe ? ` · RPE ${s.rpe}` : ''}
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
