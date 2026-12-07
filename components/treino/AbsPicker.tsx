'use client'
import clsx from 'clsx'
import { absGroups, absMissing } from '@/lib/treino/abs'
import type { ExerciseEntry, Routine } from '@/lib/treino/types'

export default function AbsPicker({
  routines,
  exercises,
  choice,
  onChoose
}: {
  routines: Routine[]
  exercises: ExerciseEntry[]
  choice: string | null
  onChoose: (group: Routine | null) => void
}) {
  const { groups, provisional } = absGroups(routines)
  const card = (on: boolean) =>
    clsx(
      'rounded-2xl border-2 bg-[#1c1c1e] p-3 text-left disabled:opacity-40',
      on ? 'border-[#d4b13a]' : 'border-transparent'
    )

  return (
    <section data-testid='abs-picker' className='pb-3'>
      <h2 className='font-bold'>Abdômen de hoje</h2>
      <p className='mb-2 text-sm text-[#8e8e93]'>
        {!groups.length
          ? 'Crie grupos na aba Treinar, em "Grupos de abdômen".'
          : provisional
            ? 'Provisório: copiado da sua ficha até você criar os grupos.'
            : 'Escolha um grupo ou nenhum.'}
      </p>
      {!!groups.length && (
        <div className='grid grid-cols-2 gap-2'>
          <button
            type='button'
            aria-pressed={!choice}
            onClick={() => onChoose(null)}
            className={card(!choice)}
          >
            <span className='font-medium'>Nenhum</span>
          </button>
          {groups.map(g => {
            const covered = !absMissing(exercises, g).length
            return (
              <button
                key={g.id}
                type='button'
                disabled={covered}
                aria-pressed={choice === g.id}
                onClick={() => onChoose(g)}
                className={card(choice === g.id)}
              >
                <span className='block font-medium'>{g.name}</span>
                <span className='block text-sm leading-snug text-[#8e8e93]'>
                  {covered
                    ? 'Já está no treino'
                    : g.exercises
                        .map(e => `${e.sets.length}× ${e.name}`)
                        .join(', ') || 'Sem exercícios'}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
