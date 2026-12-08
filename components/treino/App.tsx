'use client'
import clsx from 'clsx'
import { useEffect, useState } from 'react'
import {
  IoBarbell,
  IoList,
  IoPerson,
  IoTime
} from 'react-icons/io5'
import { logoutTreino } from '@/actions/treino'
import { ABS_PREFIX, planRoutines } from '@/lib/treino/abs'
import { fromRoutine, repeatWorkout } from '@/lib/treino/session'
import type { Routine, Workout } from '@/lib/treino/types'
import { ExerciseDetail, WorkoutDetail } from './Details'
import { ExerciseSearch, NewExercise } from './ExercisePicker'
import RoutineScreen from './RoutineScreen'
import { disableRestAlarm, useRestAlarm } from './RestAlarm'
import { Active, uid, useStore } from './store'
import { HistoryTab, ProfileTab, RoutinesTab } from './Tabs'
import { ConfirmProvider, TopBar, useConfirm } from './ui'
import WorkoutScreen from './WorkoutScreen'

type Tab = 'routines' | 'history' | 'exercises' | 'profile'

const TABS = [
  ['routines', 'Treinar', IoBarbell],
  ['history', 'Histórico', IoTime],
  ['exercises', 'Exercícios', IoList],
  ['profile', 'Perfil', IoPerson]
] as const

function Inner({ userId }: { userId: string }) {
  const store = useStore(userId)
  const confirm = useConfirm()
  const [tab, setTab] = useState<Tab>('routines')
  const [showWorkout, setShowWorkout] = useState(false)
  const [routine, setRoutine] = useState<{
    data: Routine
    isNew: boolean
  } | null>(null)
  const [workoutId, setWorkoutId] = useState<string | null>(null)
  const [exercise, setExercise] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const { state, active, setActive, dispatch, status, pending } = store
  useRestAlarm(active?.restEndsAt)

  useEffect(() => {
    const sw = navigator.serviceWorker
    if (!sw) return
    sw.register('/hevy-sw.js', { scope: '/hevy' })
      .then(async reg => {
        const worker = reg.active ?? reg.installing ?? reg.waiting
        const used = performance
          .getEntriesByType('resource')
          .map(r => r.name)
          .filter(n => n.includes('/_next/static/'))
        worker?.postMessage(['/hevy', ...used])
      })
      .catch(() => {})
  }, [])

  // o iOS às vezes deixa a página rolada depois que o teclado fecha
  useEffect(() => {
    const settle = () =>
      setTimeout(() => {
        const el = document.activeElement
        if (!el?.matches('input, textarea')) window.scrollTo(0, 0)
      }, 50)
    document.addEventListener('focusout', settle)
    return () => document.removeEventListener('focusout', settle)
  }, [])

  // reabre direto no treino em andamento
  useEffect(() => {
    if (store.ready && active) setShowWorkout(true)
  }, [store.ready])

  const begin = (next: Omit<Active, 'startedAt' | 'id' | 'notes'>) => {
    const go = () => {
      setActive({
        id: uid(),
        notes: '',
        startedAt: new Date().toISOString(),
        ...next
      })
      setWorkoutId(null)
      setShowWorkout(true)
    }
    if (!active) return go()
    confirm({
      title: 'Já existe um treino aberto',
      text: `"${active.title}" será descartado.`,
      yes: 'Descartar e começar',
      danger: true,
      onYes: go
    })
  }

  const edit = (w: Workout) => {
    const go = () => {
      setActive({
        ...w,
        exercises: w.exercises.map(e => ({
          ...e,
          sets: e.sets.map(s => ({ ...s, done: true }))
        }))
      })
      setWorkoutId(null)
      setShowWorkout(true)
    }
    if (!active) return go()
    confirm({
      title: 'Já existe um treino aberto',
      text: 'Conclua ou descarte antes de editar outro.',
      yes: 'Abrir o treino atual',
      onYes: () => setShowWorkout(true)
    })
  }

  const newRoutine = (exercises: Routine['exercises'], name = '') =>
    setRoutine({
      isNew: true,
      data: {
        id: uid(),
        name,
        position: planRoutines(state.routines).length,
        exercises
      }
    })

  const newAbsGroup = () =>
    setRoutine({
      isNew: true,
      data: {
        id: ABS_PREFIX + uid(),
        name: '',
        position: state.routines.length,
        exercises: []
      }
    })

  const workout = state.workouts.find(w => w.id === workoutId)

  const screen = () => {
    if (exercise) {
      return (
        <ExerciseDetail
          name={exercise}
          workouts={state.workouts}
          onBack={() => setExercise(null)}
        />
      )
    }
    if (showWorkout && active) {
      return (
        <WorkoutScreen
          store={store}
          active={active}
          onClose={() => setShowWorkout(false)}
          onHistory={setExercise}
        />
      )
    }
    if (routine) {
      return (
        <RoutineScreen
          store={store}
          initial={routine.data}
          isNew={routine.isNew}
          onClose={() => setRoutine(null)}
        />
      )
    }
    if (workout) {
      return (
        <WorkoutDetail
          workout={workout}
          onBack={() => setWorkoutId(null)}
          onHistory={setExercise}
          onEdit={() => edit(workout)}
          onRepeat={() =>
            begin({
              routineId: workout.routineId,
              title: workout.title,
              exercises: repeatWorkout(workout, uid)
            })
          }
          onSaveRoutine={() => {
            setWorkoutId(null)
            newRoutine(
              repeatWorkout(workout, uid).filter(e => !e.abs).map(e => ({
                ...e,
                sets: e.sets.map(({ done: _d, rpe: _r, ...s }) => ({
                  ...s,
                  repMin: s.repMin ?? s.reps,
                  repMax: s.repMax ?? s.reps
                }))
              })),
              workout.title
            )
          }}
          onDelete={() =>
            confirm({
              title: 'Excluir treino?',
              text: 'Isso não pode ser desfeito.',
              yes: 'Excluir',
              danger: true,
              onYes: () => {
                dispatch({ op: 'deleteWorkout', id: workout.id })
                setWorkoutId(null)
              }
            })
          }
        />
      )
    }
    return (
      <div className='flex h-full flex-col'>
        <TopBar
          title={TABS.find(t => t[0] === tab)![1]}
          right={
            tab === 'exercises' && (
              <button
                type='button'
                className='p-2 text-[#3d8bf7]'
                onClick={() => setCreating(true)}
              >
                Criar
              </button>
            )
          }
        />
        {tab === 'exercises' ? (
          <div className='flex min-h-0 flex-1 flex-col'>
            <ExerciseSearch
              custom={state.exercises}
              recent={[
                ...new Set(
                  state.workouts
                    .slice(0, 40)
                    .flatMap(w => w.exercises.map(e => e.name))
                )
              ]}
              onPick={e => setExercise(e.name)}
            />
          </div>
        ) : (
          <div className='min-h-0 flex-1 overflow-y-auto'>
            {!store.loaded ? (
              <p className='p-8 text-center text-[#8e8e93]'>
                {status === 'ok' || status === 'syncing'
                  ? 'Carregando...'
                  : 'Não deu para carregar. Verifique a conexão.'}
              </p>
            ) : tab === 'routines' ? (
              <RoutinesTab
                store={store}
                onStart={r =>
                  begin({
                    routineId: r.id,
                    title: r.name,
                    exercises: fromRoutine(r, uid)
                  })
                }
                onStartEmpty={() =>
                  begin({ routineId: null, title: 'Treino', exercises: [] })
                }
                onEdit={r => setRoutine({ data: r, isNew: false })}
                onNew={() => newRoutine([])}
                onNewAbs={newAbsGroup}
              />
            ) : tab === 'history' ? (
              <HistoryTab
                workouts={state.workouts}
                onOpen={w => setWorkoutId(w.id)}
              />
            ) : (
              <ProfileTab
                store={store}
                onLogout={() =>
                  confirm({
                    title: 'Sair da conta?',
                    text: pending
                      ? `${pending} alteração(ões) ainda não enviadas ficam neste aparelho.`
                      : undefined,
                    yes: 'Sair',
                    danger: true,
                    onYes: async () => {
                      await disableRestAlarm().catch(() => {})
                      await logoutTreino()
                      window.location.replace('/hevy')
                    }
                  })
                }
              />
            )}
          </div>
        )}
        {active && (
          <button
            type='button'
            onClick={() => setShowWorkout(true)}
            className='shrink-0 bg-[#1c3a63] px-4 py-3 text-left font-medium'
          >
            Treino em andamento: {active.title} — voltar
          </button>
        )}
        <nav
          className='grid shrink-0 grid-cols-4 border-t border-[#2c2c2e] bg-[#1c1c1e]'
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {TABS.map(([key, label, Icon]) => (
            <button
              key={key}
              type='button'
              onClick={() => setTab(key)}
              className={clsx(
                'flex flex-col items-center gap-1 py-2 text-xs',
                tab === key ? 'text-[#3d8bf7]' : 'text-[#8e8e93]'
              )}
            >
              <Icon className='text-2xl' />
              {label}
            </button>
          ))}
        </nav>
      </div>
    )
  }

  const warning =
    status === 'auth'
      ? 'Sessão expirada. Toque para entrar de novo.'
      : pending && status === 'offline'
        ? `Sem internet: ${pending} alteração(ões) guardadas no aparelho.`
        : pending && status === 'error'
          ? 'Erro ao sincronizar. Toque para tentar de novo.'
          : ''

  return (
    <>
      {warning && (
        <button
          type='button'
          onClick={() =>
            status === 'auth' ? window.location.reload() : store.refresh()
          }
          className='shrink-0 bg-[#4a3510] px-3 pb-2 text-sm'
          style={{
            paddingTop: 'calc(env(safe-area-inset-top) + 0.25rem)'
          }}
        >
          {warning}
        </button>
      )}
      <div className='min-h-0 flex-1'>{store.ready && screen()}</div>
      {creating && (
        <NewExercise
          onClose={() => setCreating(false)}
          onCreate={e => {
            dispatch({ op: 'putExercise', data: e })
            setCreating(false)
          }}
        />
      )}
    </>
  )
}

export default function App({ userId }: { userId: string }) {
  return (
    <ConfirmProvider>
      <Inner userId={userId} />
    </ConfirmProvider>
  )
}
