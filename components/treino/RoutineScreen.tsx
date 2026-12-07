'use client'
import { useState } from 'react'
import { isAbsGroup } from '@/lib/treino/abs'
import { historyOf } from '@/lib/treino/stats'
import type { Routine } from '@/lib/treino/types'
import ExerciseList from './ExerciseList'
import type { Store } from './store'
import { Btn, inputClass, TopBar, useConfirm } from './ui'

export default function RoutineScreen({
  store,
  initial,
  isNew,
  onClose
}: {
  store: Store
  initial: Routine
  isNew: boolean
  onClose: () => void
}) {
  const [routine, setRoutine] = useState(initial)
  const confirm = useConfirm()
  const { state, dispatch } = store
  const abs = isAbsGroup(initial)
  const dirty = JSON.stringify(routine) !== JSON.stringify(initial)

  const close = () =>
    dirty
      ? confirm({
          title: 'Sair sem salvar?',
          yes: 'Descartar',
          danger: true,
          onYes: onClose
        })
      : onClose()

  return (
    <div className='flex h-full flex-col'>
      <TopBar
        title={
          abs
            ? isNew
              ? 'Novo grupo de abs'
              : 'Editar grupo'
            : isNew
              ? 'Nova rotina'
              : 'Editar rotina'
        }
        left={
          <button type='button' onClick={close} className='p-2 text-[#3d8bf7]'>
            Cancelar
          </button>
        }
        right={
          <button
            type='button'
            disabled={!routine.name.trim()}
            onClick={() => {
              dispatch({ op: 'putRoutine', data: routine })
              onClose()
            }}
            className='rounded-full bg-[#3d8bf7] px-4 py-2 font-medium disabled:opacity-40'
          >
            Salvar
          </button>
        }
      />
      <ExerciseList
        mode='routine'
        exercises={routine.exercises}
        onChange={exercises => setRoutine(r => ({ ...r, exercises }))}
        previous={name => historyOf(state.workouts, name)[0]?.sets}
        custom={state.exercises}
        recent={[]}
        onCreate={e => dispatch({ op: 'putExercise', data: e })}
        header={
          <div className='px-4 pt-4'>
            <input
              className={inputClass}
              placeholder={abs ? 'Nome do grupo' : 'Nome da rotina'}
              value={routine.name}
              onChange={e =>
                setRoutine(r => ({ ...r, name: e.target.value }))
              }
            />
          </div>
        }
        footer={
          !isNew && (
            <Btn
              tone='danger'
              className='w-full'
              onClick={() =>
                confirm({
                  title: `Excluir ${initial.name}?`,
                  text: 'O histórico de treinos não é apagado.',
                  yes: abs ? 'Excluir grupo' : 'Excluir rotina',
                  danger: true,
                  onYes: () => {
                    dispatch({ op: 'deleteRoutine', id: routine.id })
                    onClose()
                  }
                })
              }
            >
              {abs ? 'Excluir grupo' : 'Excluir rotina'}
            </Btn>
          )
        }
      />
    </div>
  )
}
