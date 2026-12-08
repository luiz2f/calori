'use client'
import { useEffect, useRef, useState } from 'react'
import { IoChevronDown, IoStopwatchOutline } from 'react-icons/io5'
import { chooseAbs } from '@/lib/treino/abs'
import {
  endOf,
  finishedExercises,
  LONG_WORKOUT_SECS,
  routineFromWorkout,
  structureChanged,
  SUGGESTED_SECS
} from '@/lib/treino/session'
import {
  formatClock,
  formatDuration,
  historyOf,
  setCountOf,
  volumeOf
} from '@/lib/treino/stats'
import type { ExerciseEntry, Op, Workout } from '@/lib/treino/types'
import AbsPicker from './AbsPicker'
import DurationSheet from './DurationSheet'
import ExerciseList from './ExerciseList'
import { Active, Store, uid } from './store'
import { Btn, inputClass, Sheet, TopBar, useConfirm } from './ui'

let audio: AudioContext | null = null

/** O iOS só libera som depois de um toque: chamar dentro de um clique. */
function unlockAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
  } catch {
    audio = null
  }
}

function beep() {
  navigator.vibrate?.([200, 100, 200])
  if (!audio) return
  for (const delay of [0, 0.25, 0.5]) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = 880
    gain.gain.value = 0.2
    osc.connect(gain).connect(audio.destination)
    osc.start(audio.currentTime + delay)
    osc.stop(audio.currentTime + delay + 0.15)
  }
}

function useNow() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const t = setInterval(tick, 500)
    // ao voltar da tela apagada, atualiza na hora
    // sem captura: "focus" aqui é o da janela, não o de cada botão
    const events = ['visibilitychange', 'pageshow', 'focus']
    events.forEach(e => window.addEventListener(e, tick))
    return () => {
      clearInterval(t)
      events.forEach(e => window.removeEventListener(e, tick))
    }
  }, [])
  return now
}

/** Mantém a tela acesa durante o treino. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const request = async () => {
      try {
        if (document.visibilityState === 'visible') {
          lock = await navigator.wakeLock?.request('screen')
        }
      } catch {
        // sem suporte ou bateria fraca: segue sem
      }
    }
    // o iOS pode recusar ou soltar a trava: pede de novo num toque
    const retry = () => {
      if (!lock || lock.released) request()
    }
    request()
    document.addEventListener('visibilitychange', request)
    document.addEventListener('click', retry)
    return () => {
      document.removeEventListener('visibilitychange', request)
      document.removeEventListener('click', retry)
      lock?.release().catch(() => {})
    }
  }, [])
}

export default function WorkoutScreen({
  store,
  active,
  onClose,
  onHistory
}: {
  store: Store
  active: Active
  onClose: () => void
  onHistory: (name: string) => void
}) {
  const { state, setActive, dispatch } = store
  const confirm = useConfirm()
  const now = useNow()
  const editing = !!active.endedAt
  const [finishing, setFinishing] = useState(false)
  const [timerSheet, setTimerSheet] = useState(false)
  const [durationSheet, setDurationSheet] = useState(false)
  // treino longo demais: null = padrão (1h ao concluir, manter ao editar)
  const [asHour, setAsHour] = useState<boolean | null>(null)
  const [updateRoutine, setUpdateRoutine] = useState(false)
  const beeped = useRef<number | null>(null)
  useWakeLock()

  const patch = (p: Partial<Active>) =>
    setActive(a => (a ? { ...a, ...p } : a))

  const seconds =
    (endOf(active, now) - new Date(active.startedAt).getTime()) / 1000
  const tooLong = seconds > LONG_WORKOUT_SECS
  const useHour = tooLong && (asHour ?? !editing)
  const savedSecs = useHour ? SUGGESTED_SECS : seconds
  const restLeft = active.restEndsAt ? (active.restEndsAt - now) / 1000 : 0

  useEffect(() => {
    const endsAt = active.restEndsAt
    if (!endsAt || endsAt > now || beeped.current === endsAt) return
    beeped.current = endsAt
    // não apita se o descanso venceu há muito tempo (app estava fechado)
    if (now - endsAt < 15000) beep()
  }, [now, active.restEndsAt])

  // vencido há pouco continua na tela: sumir sozinho parecia reinício
  const restOver =
    !editing && active.restEndsAt && restLeft <= 0 && -restLeft < 15 * 60
      ? -restLeft
      : null

  const startRest = (rest: number) => {
    unlockAudio()
    if (editing || !rest) return
    patch({ restEndsAt: Date.now() + rest * 1000, restTotal: rest })
  }

  const previousWorkouts = state.workouts.filter(
    w => w.id !== active.id && w.startedAt < active.startedAt
  )
  const previous = (name: string) =>
    historyOf(previousWorkouts, name)[0]?.sets
  const recent = [
    ...new Set(
      state.workouts.slice(0, 40).flatMap(w => w.exercises.map(e => e.name))
    )
  ]

  const routine = state.routines.find(r => r.id === active.routineId)
  const done = finishedExercises(active.exercises)
  const pendingSets =
    active.exercises.reduce((n, e) => n + e.sets.length, 0) -
    done.reduce((n, e) => n + e.sets.length, 0)
  const changed =
    !editing && !!routine && structureChanged(routine, active.exercises)

  const discard = () =>
    confirm({
      title: editing ? 'Descartar alterações?' : 'Descartar treino?',
      text: editing
        ? 'O treino salvo continua como estava.'
        : 'As séries marcadas serão perdidas.',
      yes: 'Descartar',
      danger: true,
      onYes: () => {
        setActive(null)
        onClose()
      }
    })

  const save = () => {
    const workout: Workout = {
      id: active.id,
      routineId: active.routineId,
      title: active.title.trim() || 'Treino',
      notes: active.notes,
      startedAt: active.startedAt,
      endedAt: new Date(
        useHour
          ? Date.parse(active.startedAt) + SUGGESTED_SECS * 1000
          : endOf(active, Date.now())
      ).toISOString(),
      exercises: done
    }
    const ops: Op[] = [{ op: 'putWorkout', data: workout }]
    if (updateRoutine && routine) {
      ops.push({
        op: 'putRoutine',
        data: routineFromWorkout(routine, active.exercises)
      })
    }
    dispatch(...ops)
    setActive(null)
    onClose()
  }

  const setExercises = (exercises: ExerciseEntry[]) => patch({ exercises })

  return (
    <div className='flex h-full flex-col'>
      <TopBar
        left={
          <div className='flex items-center gap-2'>
            <button
              type='button'
              aria-label='Minimizar'
              onClick={onClose}
              className='rounded-full bg-black/40 p-2.5 text-xl'
            >
              <IoChevronDown />
            </button>
          </div>
        }
        title={
          <button
            type='button'
            aria-label='Ajustar horário'
            onClick={() => setDurationSheet(true)}
            className='min-h-11 px-3 font-bold text-[#3d8bf7]'
          >
            {formatDuration(seconds)}
          </button>
        }
        right={
          <>
            {!editing && (
              <button
                type='button'
                aria-label='Cronômetro'
                onClick={() => {
                  unlockAudio()
                  setTimerSheet(true)
                }}
                className='rounded-full bg-black/40 p-2.5 text-xl'
              >
                <IoStopwatchOutline />
              </button>
            )}
            <button
              type='button'
              onClick={() => setFinishing(true)}
              className='rounded-full bg-[#3d8bf7] px-4 py-2 font-medium'
            >
              {editing ? 'Salvar' : 'Concluir'}
            </button>
          </>
        }
      />

      <ExerciseList
        mode='workout'
        exercises={active.exercises}
        onChange={setExercises}
        previous={previous}
        custom={state.exercises}
        recent={recent}
        onCreate={e => dispatch({ op: 'putExercise', data: e })}
        onSetDone={e => startRest(e.rest)}
        onHistory={onHistory}
        header={
          <div className='grid grid-cols-3 border-b border-[#2c2c2e] px-4 py-3'>
            {[
              ['Duração', formatDuration(seconds)],
              ['Volume', `${volumeOf(active.exercises)} kg`],
              ['Séries', String(setCountOf(active.exercises))]
            ].map(([label, value]) => (
              <div
                key={label}
                onClick={
                  label === 'Duração' ? () => setDurationSheet(true) : undefined
                }
              >
                <p className='text-sm text-[#8e8e93]'>{label}</p>
                <p className='text-lg'>{value}</p>
              </div>
            ))}
          </div>
        }
        after={
          <AbsPicker
            routines={state.routines}
            exercises={active.exercises}
            choice={
              active.absChoice !== undefined
                ? active.absChoice
                : (active.exercises.findLast(e => e.abs)?.abs ?? null)
            }
            onChoose={group =>
              patch({
                absChoice: group?.id ?? null,
                exercises: chooseAbs(active.exercises, group, uid)
              })
            }
          />
        }
        footer={
          <Btn tone='danger' className='w-full' onClick={discard}>
            {editing ? 'Descartar alterações' : 'Descartar treino'}
          </Btn>
        }
      />

      {restLeft > 0 && (
        <div
          data-testid='rest-timer'
          className='shrink-0 bg-[#1c1c1e]'
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className='h-1 bg-[#2c2c2e]'>
            <div
              className='h-1 bg-[#3d8bf7]'
              style={{
                width: `${Math.min(100, (restLeft / (active.restTotal || 1)) * 100)}%`
              }}
            />
          </div>
          <div className='flex items-center justify-between gap-2 p-2'>
            <Btn
              className='!bg-[#2c2c2e]'
              onClick={() =>
                patch({ restEndsAt: active.restEndsAt! - 15000 })
              }
            >
              -15
            </Btn>
            <span className='text-3xl font-bold tabular-nums'>
              {formatClock(Math.ceil(restLeft))}
            </span>
            <Btn
              className='!bg-[#2c2c2e]'
              onClick={() =>
                patch({
                  restEndsAt: active.restEndsAt! + 15000,
                  restTotal: (active.restTotal || 0) + 15
                })
              }
            >
              +15
            </Btn>
            <Btn tone='blue' onClick={() => patch({ restEndsAt: null })}>
              Pular
            </Btn>
          </div>
        </div>
      )}

      {restOver !== null && (
        <div
          data-testid='rest-done'
          className='flex shrink-0 items-center justify-between gap-2 bg-[#1c3015] p-2 pl-4'
          style={{
            paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.5rem)'
          }}
        >
          <span className='font-medium'>
            Descanso acabou há{' '}
            <span className='tabular-nums'>
              {formatClock(Math.floor(restOver))}
            </span>
          </span>
          <Btn tone='blue' onClick={() => patch({ restEndsAt: null })}>
            OK
          </Btn>
        </div>
      )}

      {timerSheet && (
        <Sheet title='Cronômetro' onClose={() => setTimerSheet(false)}>
          <div className='grid grid-cols-3 gap-2'>
            {[45, 60, 75, 90, 120, 150, 180, 240, 300].map(s => (
              <Btn
                key={s}
                onClick={() => {
                  startRest(s)
                  setTimerSheet(false)
                }}
              >
                {formatClock(s)}
              </Btn>
            ))}
          </div>
        </Sheet>
      )}

      {durationSheet && (
        <DurationSheet
          startedAt={active.startedAt}
          seconds={seconds}
          editing={editing}
          fixed={active.durationSecs != null}
          onChange={patch}
          onClose={() => setDurationSheet(false)}
        />
      )}

      {finishing && (
        <Sheet
          top
          title={editing ? 'Salvar treino' : 'Concluir treino'}
          onClose={() => setFinishing(false)}
        >
          <input
            className={inputClass}
            placeholder='Título'
            value={active.title}
            onChange={e => patch({ title: e.target.value })}
          />
          <textarea
            className={inputClass}
            rows={3}
            placeholder='Como foi o treino? (RIR, dores, energia)'
            value={active.notes}
            onChange={e => patch({ notes: e.target.value })}
          />
          <p className='text-center text-[#a0a0a5]'>
            {formatDuration(savedSecs)} · {volumeOf(done)} kg ·{' '}
            {setCountOf(done)} séries
          </p>
          {tooLong && (
            <div className='rounded-xl bg-[#2e2610] p-3'>
              <p className='mb-2 text-center text-[#f0b43c]'>
                O cronômetro marca {formatDuration(seconds)}. Salvar como 1
                hora?
              </p>
              <div className='grid grid-cols-2 gap-2'>
                <Btn
                  tone={useHour ? 'blue' : 'dark'}
                  aria-pressed={useHour}
                  onClick={() => setAsHour(true)}
                >
                  1 hora
                </Btn>
                <Btn
                  tone={useHour ? 'dark' : 'blue'}
                  aria-pressed={!useHour}
                  onClick={() => setAsHour(false)}
                >
                  Manter
                </Btn>
              </div>
            </div>
          )}
          {pendingSets > 0 && (
            <p className='text-center text-[#f0b43c]'>
              {pendingSets} série(s) sem ✓ não serão salvas.
            </p>
          )}
          {changed && (
            <label className='flex items-center gap-3 rounded-xl bg-[#1c1c1e] p-3'>
              <input
                type='checkbox'
                className='h-5 w-5'
                checked={updateRoutine}
                onChange={e => setUpdateRoutine(e.target.checked)}
              />
              Atualizar a rotina com as mudanças
            </label>
          )}
          <Btn tone='blue' disabled={!done.length} onClick={save}>
            Salvar treino
          </Btn>
          {!done.length && (
            <p className='text-center text-sm text-[#8e8e93]'>
              Marque ao menos uma série.
            </p>
          )}
          <Btn onClick={() => setFinishing(false)}>Continuar treinando</Btn>
        </Sheet>
      )}
    </div>
  )
}
