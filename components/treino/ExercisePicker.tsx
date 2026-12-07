'use client'
import clsx from 'clsx'
import { useState } from 'react'
import { IoCheckmark, IoClose } from 'react-icons/io5'
import { allExercises, LibExercise, MUSCLES } from '@/lib/treino/library'
import type { CustomExercise, Kind } from '@/lib/treino/types'
import { uid } from './store'
import { Avatar, Btn, inputClass, Sheet, TopBar } from './ui'

export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const KIND_LABEL: Record<Kind, string> = {
  weight: 'Peso e reps',
  reps: 'Só reps',
  time: 'Tempo'
}

export function ExerciseSearch({
  custom,
  selected,
  recent,
  onPick
}: {
  custom: CustomExercise[]
  selected?: string[]
  recent: string[]
  onPick: (e: LibExercise) => void
}) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState('')
  const rank = new Map(recent.map((n, i) => [n, i]))
  const words = norm(q).split(' ').filter(Boolean)
  const list = allExercises(custom)
    .filter(e => !muscle || e.muscle === muscle)
    .filter(e => words.every(w => norm(e.name).includes(w)))
    .sort((a, b) => (rank.get(a.name) ?? 1e9) - (rank.get(b.name) ?? 1e9))

  return (
    <>
      <div className='shrink-0 space-y-2 p-3'>
        <input
          className={inputClass}
          placeholder='Buscar exercício'
          value={q}
          onChange={e => setQ(e.target.value)}
          autoCorrect='off'
          enterKeyHint='search'
        />
        <div className='flex gap-2 overflow-x-auto'>
          {['', ...MUSCLES].map(m => (
            <button
              key={m}
              type='button'
              onClick={() => setMuscle(m)}
              className={clsx(
                'shrink-0 rounded-full px-3 py-1.5 text-sm',
                muscle === m ? 'bg-[#3d8bf7]' : 'bg-[#1c1c1e]'
              )}
            >
              {m || 'Todos'}
            </button>
          ))}
        </div>
      </div>
      <ul className='min-h-0 flex-1 overflow-y-auto px-3 pb-4'>
        {list.map(e => (
          <li key={e.name}>
            <button
              type='button'
              onClick={() => onPick(e)}
              className='flex w-full items-center gap-3 border-b border-[#1c1c1e] py-2.5 text-left active:opacity-60'
            >
              <Avatar name={e.name} muscle={e.muscle} />
              <span className='flex-1'>
                <span className='block'>{e.name}</span>
                <span className='text-sm text-[#8e8e93]'>{e.muscle}</span>
              </span>
              {selected?.includes(e.name) && (
                <IoCheckmark className='text-2xl text-[#3d8bf7]' />
              )}
            </button>
          </li>
        ))}
        {!list.length && (
          <li className='py-6 text-center text-[#8e8e93]'>Nada encontrado</li>
        )}
      </ul>
    </>
  )
}

export function NewExercise({
  onClose,
  onCreate
}: {
  onClose: () => void
  onCreate: (e: CustomExercise) => void
}) {
  const [name, setName] = useState('')
  const [muscle, setMuscle] = useState(MUSCLES[0])
  const [kind, setKind] = useState<Kind>('weight')
  const chip = (on: boolean) =>
    clsx(
      'rounded-full px-3 py-1.5 text-sm',
      on ? 'bg-[#3d8bf7]' : 'bg-[#2c2c2e]'
    )
  return (
    <Sheet top title='Novo exercício' onClose={onClose}>
      <input
        className={inputClass}
        placeholder='Nome'
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <div className='flex flex-wrap gap-2'>
        {MUSCLES.map(m => (
          <button
            key={m}
            type='button'
            className={chip(m === muscle)}
            onClick={() => setMuscle(m)}
          >
            {m}
          </button>
        ))}
      </div>
      <div className='flex flex-wrap gap-2'>
        {(Object.keys(KIND_LABEL) as Kind[]).map(k => (
          <button
            key={k}
            type='button'
            className={chip(k === kind)}
            onClick={() => setKind(k)}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <Btn
        tone='blue'
        disabled={!name.trim()}
        onClick={() =>
          onCreate({ id: uid(), name: name.trim(), muscle, kind })
        }
      >
        Criar
      </Btn>
    </Sheet>
  )
}

export default function ExercisePicker({
  custom,
  recent,
  single,
  onClose,
  onCreate,
  onDone
}: {
  custom: CustomExercise[]
  recent: string[]
  single?: boolean
  onClose: () => void
  onCreate: (e: CustomExercise) => void
  onDone: (list: LibExercise[]) => void
}) {
  const [picked, setPicked] = useState<LibExercise[]>([])
  const [creating, setCreating] = useState(false)

  const pick = (e: LibExercise) => {
    if (single) return onDone([e])
    setPicked(p =>
      p.some(x => x.name === e.name)
        ? p.filter(x => x.name !== e.name)
        : [...p, e]
    )
  }

  return (
    <div className='fixed inset-0 z-40 flex flex-col bg-black'>
      <TopBar
        title={single ? 'Substituir' : 'Adicionar exercício'}
        left={
          <button
            type='button'
            aria-label='Fechar'
            onClick={onClose}
            className='p-2 text-2xl'
          >
            <IoClose />
          </button>
        }
        right={
          <button
            type='button'
            onClick={() => setCreating(true)}
            className='p-2 text-[#3d8bf7]'
          >
            Criar
          </button>
        }
      />
      <ExerciseSearch
        custom={custom}
        recent={recent}
        selected={picked.map(p => p.name)}
        onPick={pick}
      />
      {picked.length > 0 && (
        <div
          className='shrink-0 p-3'
          style={{
            paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)'
          }}
        >
          <Btn tone='blue' className='w-full' onClick={() => onDone(picked)}>
            Adicionar {picked.length}
          </Btn>
        </div>
      )}
      {creating && (
        <NewExercise
          onClose={() => setCreating(false)}
          onCreate={e => {
            onCreate(e)
            setCreating(false)
            pick(e)
          }}
        />
      )}
    </div>
  )
}
