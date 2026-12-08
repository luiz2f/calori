'use client'
import clsx from 'clsx'
import { useState } from 'react'
import {
  IoAdd,
  IoCheckmark,
  IoClipboardOutline,
  IoDocumentTextOutline,
  IoEllipsisVertical,
  IoStopwatchOutline
} from 'react-icons/io5'
import type { LibExercise } from '@/lib/treino/library'
import {
  completeSet,
  emptySet,
  ghostSets,
  newEntry
} from '@/lib/treino/session'
import { formatClock, formatSet, previousSets } from '@/lib/treino/stats'
import type {
  CustomExercise,
  ExerciseEntry,
  SetEntry,
  SetType
} from '@/lib/treino/types'
import ExercisePicker from './ExercisePicker'
import Keypad, { KeypadKey, typeKey } from './Keypad'
import { uid } from './store'
import SwipeRow from './SwipeRow'
import { Avatar, Btn, inputClass, Sheet } from './ui'

type Field = 'kg' | 'reps' | 'secs' | 'repMin' | 'repMax'
type Focus = {
  uid: string
  set: number
  field: Field
  text: string
  fresh: boolean
}

const fmt = (n: number | null | undefined) =>
  n == null ? '' : String(n).replace('.', ',')

const parse = (t: string) => {
  if (!t) return null
  const n = Number(t.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const TYPE_LABEL: Record<SetType, string> = {
  normal: 'Normal',
  warmup: 'Aquecimento',
  failure: 'Até a falha',
  drop: 'Drop set'
}
const TYPE_MARK = { warmup: 'A', failure: 'F', drop: 'D' } as const
const TYPE_COLOR = {
  normal: 'text-white',
  warmup: 'text-[#f0b43c]',
  failure: 'text-[#e0604f]',
  drop: 'text-[#4f8ef7]'
}
const RPES = [10, 9.5, 9, 8.5, 8, 7, 6]
const RESTS = [0, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300]

function fieldsOf(
  e: ExerciseEntry,
  mode: 'workout' | 'routine'
): Field[] {
  const main: Field[] =
    e.kind === 'time'
      ? ['secs']
      : mode === 'routine'
        ? ['repMin', 'repMax']
        : ['reps']
  return e.kind === 'weight' ? ['kg', ...main] : main
}

export default function ExerciseList({
  mode,
  exercises,
  onChange,
  previous,
  custom,
  recent,
  onCreate,
  onSetDone,
  onHistory,
  header,
  after,
  footer
}: {
  mode: 'workout' | 'routine'
  exercises: ExerciseEntry[]
  onChange: (list: ExerciseEntry[]) => void
  previous: (name: string) => SetEntry[] | undefined
  custom: CustomExercise[]
  recent: string[]
  onCreate: (e: CustomExercise) => void
  onSetDone?: (exercise: ExerciseEntry) => void
  onHistory?: (name: string) => void
  header?: React.ReactNode
  /** logo depois dos exercícios */
  after?: React.ReactNode
  footer?: React.ReactNode
}) {
  const [focus, setFocus] = useState<Focus | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [setMenuAt, setSetMenu] = useState<[string, number] | null>(null)
  const [restFor, setRestFor] = useState<string | null>(null)
  const [noteFor, setNoteFor] = useState<
    [string, 'note' | 'sessionNote'] | null
  >(null)
  const [picker, setPicker] = useState<{ replace?: string } | null>(null)
  const [swiped, setSwiped] = useState<string | null>(null)
  const workout = mode === 'workout'

  const patch = (id: string, fn: (e: ExerciseEntry) => ExerciseEntry) =>
    onChange(exercises.map(e => (e.uid === id ? fn(e) : e)))

  const patchSet = (id: string, i: number, p: Partial<SetEntry>) =>
    patch(id, e => ({
      ...e,
      sets: e.sets.map((s, j) => (j === i ? { ...s, ...p } : s))
    }))

  const find = (id: string) => exercises.find(e => e.uid === id)

  const open = (e: ExerciseEntry, set: number, field: Field) => {
    setFocus({
      uid: e.uid,
      set,
      field,
      text: fmt(e.sets[set][field]),
      fresh: true
    })
    // espera o teclado ocupar o espaço antes de rolar até o campo
    setTimeout(() => {
      document
        .getElementById(`cell-${e.uid}-${set}-${field}`)
        ?.scrollIntoView({ block: 'nearest' })
    }, 30)
  }

  const onKey = (key: KeypadKey) => {
    if (!focus) return
    const e = find(focus.uid)
    if (!e || !e.sets[focus.set]) return setFocus(null)
    if (key === 'hide') return setFocus(null)
    if (key === 'ok') {
      const fields = fieldsOf(e, mode)
      const next = fields[fields.indexOf(focus.field) + 1]
      return next ? open(e, focus.set, next) : setFocus(null)
    }
    // +/- num campo vazio parte do valor que aparece em cinza
    let base = focus.text
    if (!base && (key === 'plus' || key === 'minus')) {
      const ghost = ghostSets(
        previousSets(previous(e.name), e.sets),
        e.sets
      )[focus.set]
      base = fmt(ghost?.[focus.field])
    }
    const text = typeKey(base, key, focus.fresh, focus.field === 'kg')
    setFocus({ ...focus, text, fresh: false })
    patchSet(focus.uid, focus.set, { [focus.field]: parse(text) })
  }

  const toggleDone = (e: ExerciseEntry, i: number) => {
    setFocus(null)
    const set = e.sets[i]
    if (set.done) return patchSet(e.uid, i, { done: false })
    const ghost = ghostSets(previousSets(previous(e.name), e.sets), e.sets)[i]
    patchSet(e.uid, i, completeSet(set, ghost))
    onSetDone?.(e)
  }

  const move = (id: string, delta: number) => {
    const i = exercises.findIndex(e => e.uid === id)
    const j = i + delta
    if (j < 0 || j >= exercises.length) return
    const list = [...exercises]
    ;[list[i], list[j]] = [list[j], list[i]]
    onChange(list)
  }

  const toggleSuperset = (id: string) => {
    const i = exercises.findIndex(e => e.uid === id)
    const e = exercises[i]
    if (e.superset != null) {
      const group = e.superset
      const left = exercises.filter(x => x.superset === group).length - 1
      return onChange(
        exercises.map(x =>
          x.uid === id || (left < 2 && x.superset === group)
            ? { ...x, superset: null }
            : x
        )
      )
    }
    const next = exercises[i + 1]
    if (!next) return
    const group =
      next.superset ??
      Math.max(0, ...exercises.map(x => x.superset ?? 0)) + 1
    onChange(
      exercises.map((x, j) =>
        j === i || j === i + 1 ? { ...x, superset: group } : x
      )
    )
  }

  const cell = (
    e: ExerciseEntry,
    i: number,
    field: Field,
    placeholder: string
  ) => {
    const s = e.sets[i]
    const on =
      focus?.uid === e.uid && focus.set === i && focus.field === field
    const value = on ? focus.text : fmt(s[field])
    return (
      <button
        type='button'
        id={`cell-${e.uid}-${i}-${field}`}
        aria-label={`${field} série ${i + 1} ${e.name}`}
        onClick={() => open(e, i, field)}
        className={clsx(
          'h-11 w-full min-w-0 rounded-xl border text-center text-[17px]',
          s.done && !on ? 'border-transparent' : 'border-[#2c2c2e]',
          on && '!border-[#3d8bf7] ring-1 ring-[#3d8bf7]',
          value ? 'text-white' : 'text-[#6d6d72]'
        )}
      >
        {value || placeholder}
      </button>
    )
  }

  const menuEx = menu ? find(menu) : undefined
  const setEx = setMenuAt ? find(setMenuAt[0]) : undefined
  const noteEx = noteFor ? find(noteFor[0]) : undefined

  return (
    <>
      <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain pb-10'>
        {header}
        {exercises.map((e, index) => {
          const prevs = previousSets(previous(e.name), e.sets)
          const ghosts = ghostSets(prevs, e.sets)
          const fields = fieldsOf(e, mode)
          const weight = e.kind === 'weight'
          const cols = workout
            ? weight
              ? 'grid-cols-[2.75rem_1fr_4.5rem_4.5rem_2.75rem]'
              : 'grid-cols-[2.75rem_1fr_7rem_2.75rem]'
            : fields.length === 3
              ? 'grid-cols-[2.75rem_1fr_1fr_1fr]'
              : fields.length === 2
                ? 'grid-cols-[2.75rem_1fr_1fr]'
                : 'grid-cols-[2.75rem_1fr]'
          let n = 0
          return (
            <section
              key={e.uid}
              className={clsx(
                'pt-5',
                e.superset != null && 'border-l-4 border-[#9b6cf0]'
              )}
            >
              <div className='px-4'>
                {e.superset != null && (
                  <span className='mb-2 inline-block rounded bg-[#9b6cf0] px-2 text-xs font-bold'>
                    Superset
                  </span>
                )}
                <div className='flex items-center gap-3'>
                  <Avatar name={e.name} muscle={e.muscle} />
                  <button
                    type='button'
                    onClick={() => onHistory?.(e.name)}
                    className='flex-1 text-left text-[19px] font-bold leading-tight text-[#3d8bf7]'
                  >
                    {e.name}
                  </button>
                  <button
                    type='button'
                    aria-label={`Opções de ${e.name}`}
                    onClick={() => {
                      setFocus(null)
                      setMenu(e.uid)
                    }}
                    className='p-2 text-xl'
                  >
                    <IoEllipsisVertical />
                  </button>
                </div>
                <div className='mt-3 flex gap-2'>
                  <Btn onClick={() => setRestFor(e.uid)}>
                    <IoStopwatchOutline />
                    Descanso: {e.rest ? formatClock(e.rest) : '--'}
                  </Btn>
                  <Btn
                    onClick={() =>
                      setNoteFor([e.uid, workout ? 'sessionNote' : 'note'])
                    }
                  >
                    <IoDocumentTextOutline />
                    Nota
                  </Btn>
                </div>
                {e.note && (
                  <p className='mt-3 flex gap-3 whitespace-pre-line leading-snug'>
                    <IoClipboardOutline className='mt-0.5 shrink-0 text-xl' />
                    {e.note}
                  </p>
                )}
                {workout && e.sessionNote && (
                  <button
                    type='button'
                    onClick={() => setNoteFor([e.uid, 'sessionNote'])}
                    className='mt-2 w-full whitespace-pre-line rounded-xl bg-[#2a2410] p-3 text-left'
                  >
                    {e.sessionNote}
                  </button>
                )}
              </div>

              <div
                className={clsx(
                  'mt-3 grid items-center gap-2 px-4 text-center text-xs uppercase text-[#8e8e93]',
                  cols
                )}
              >
                <span>Série</span>
                {workout && <span>Anterior</span>}
                {weight && <span>Kg</span>}
                {e.kind === 'time' ? (
                  <span>Seg</span>
                ) : workout ? (
                  <span>Reps</span>
                ) : (
                  <>
                    <span>Reps mín</span>
                    <span>Reps máx</span>
                  </>
                )}
                {workout && <IoCheckmark className='mx-auto text-lg' />}
              </div>

              {e.sets.map((s, i) => {
                if (s.type !== 'warmup') n++
                const prev = prevs[i]
                const ghost = ghosts[i]
                const range =
                  s.repMin != null
                    ? `${s.repMin}-${s.repMax ?? s.repMin}`
                    : ''
                const row = `${e.uid}:${i}`
                return (
                  <SwipeRow
                    key={i}
                    label={`Apagar série ${i + 1} de ${e.name}`}
                    open={swiped === row}
                    onOpenChange={isOpen => {
                      if (isOpen) setFocus(null)
                      setSwiped(isOpen ? row : null)
                    }}
                    onDelete={() => {
                      setSwiped(null)
                      setFocus(null)
                      patch(e.uid, x => ({
                        ...x,
                        sets: x.sets.filter((_, j) => j !== i)
                      }))
                    }}
                    className={
                      workout && s.done ? 'bg-[#1c3015]' : 'bg-black'
                    }
                  >
                  <div
                    data-done={s.done ? 'true' : undefined}
                    className={clsx('grid items-center gap-2 px-4 py-1', cols)}
                  >
                    <button
                      type='button'
                      aria-label={`Opções da série ${i + 1} de ${e.name}`}
                      onClick={() => {
                        setFocus(null)
                        setSetMenu([e.uid, i])
                      }}
                      className={clsx(
                        'h-11 rounded-xl text-lg font-bold',
                        !s.done && 'bg-[#1c1c1e]',
                        TYPE_COLOR[s.type]
                      )}
                    >
                      {s.type === 'normal' ? n : TYPE_MARK[s.type]}
                      {s.rpe ? (
                        <span className='block text-[10px] font-normal leading-none text-[#a0a0a5]'>
                          @{fmt(s.rpe)}
                        </span>
                      ) : null}
                    </button>
                    {workout && (
                      <span className='truncate text-center text-[#6d6d72]'>
                        {prev ? formatSet(prev, e.kind) : '-'}
                      </span>
                    )}
                    {weight && cell(e, i, 'kg', fmt(ghost?.kg) || '-')}
                    {e.kind === 'time' &&
                      cell(e, i, 'secs', fmt(prev?.secs) || '-')}
                    {e.kind !== 'time' &&
                      workout &&
                      cell(
                        e,
                        i,
                        'reps',
                        fmt(prev?.reps) || range || '-'
                      )}
                    {e.kind !== 'time' && !workout && (
                      <>
                        {cell(e, i, 'repMin', '-')}
                        {cell(e, i, 'repMax', '-')}
                      </>
                    )}
                    {workout && (
                      <button
                        type='button'
                        aria-label={`Concluir série ${i + 1} de ${e.name}`}
                        aria-pressed={!!s.done}
                        onClick={() => toggleDone(e, i)}
                        className={clsx(
                          'flex h-11 items-center justify-center rounded-xl text-xl',
                          s.done ? 'bg-[#6fbf3f]' : 'bg-[#1c1c1e]'
                        )}
                      >
                        <IoCheckmark />
                      </button>
                    )}
                  </div>
                  </SwipeRow>
                )
              })}
              <div className='px-4 pt-2'>
                <Btn
                  className='w-full'
                  onClick={() => {
                    const last = e.sets[e.sets.length - 1]
                    patch(e.uid, x => ({
                      ...x,
                      sets: [
                        ...x.sets,
                        last
                          ? { ...last, done: false, rpe: null }
                          : emptySet()
                      ]
                    }))
                  }}
                >
                  <IoAdd /> Adicionar série
                </Btn>
              </div>
              {index === exercises.length - 1 && <div className='h-2' />}
            </section>
          )
        })}
        <div className='space-y-3 px-4 pt-6'>
          {after}
          <Btn tone='blue' className='w-full' onClick={() => setPicker({})}>
            <IoAdd /> Adicionar exercício
          </Btn>
          {footer}
        </div>
      </div>

      {focus && (
        <Keypad decimal={focus.field === 'kg'} onKey={onKey} />
      )}

      {menuEx && (
        <Sheet title={menuEx.name} onClose={() => setMenu(null)}>
          {[
            ['Mover para cima', () => move(menuEx.uid, -1)],
            ['Mover para baixo', () => move(menuEx.uid, 1)],
            [
              menuEx.superset != null
                ? 'Tirar do superset'
                : 'Superset com o próximo',
              () => toggleSuperset(menuEx.uid)
            ],
            ['Substituir exercício', () => setPicker({ replace: menuEx.uid })],
            ['Editar nota fixa', () => setNoteFor([menuEx.uid, 'note'])],
            [
              menuEx.kind === 'weight'
                ? 'Esconder coluna KG'
                : 'Mostrar coluna KG',
              () =>
                patch(menuEx.uid, x => ({
                  ...x,
                  kind: x.kind === 'weight' ? 'reps' : 'weight'
                }))
            ]
          ].map(([label, action]) => (
            <Btn
              key={label as string}
              onClick={() => {
                setMenu(null)
                ;(action as () => void)()
              }}
            >
              {label as string}
            </Btn>
          ))}
          <Btn
            tone='danger'
            onClick={() => {
              setMenu(null)
              onChange(exercises.filter(x => x.uid !== menuEx.uid))
            }}
          >
            Remover exercício
          </Btn>
        </Sheet>
      )}

      {setMenuAt && setEx?.sets[setMenuAt[1]] && (
        <Sheet
          title={`Série ${setMenuAt[1] + 1}`}
          onClose={() => setSetMenu(null)}
        >
          <div className='grid grid-cols-2 gap-2'>
            {(Object.keys(TYPE_LABEL) as SetType[]).map(t => (
              <Btn
                key={t}
                tone={setEx.sets[setMenuAt[1]].type === t ? 'blue' : 'dark'}
                onClick={() => {
                  patchSet(setEx.uid, setMenuAt[1], { type: t })
                  setSetMenu(null)
                }}
              >
                {TYPE_LABEL[t]}
              </Btn>
            ))}
          </div>
          {workout && (
            <>
              <p className='mt-2 text-sm text-[#8e8e93]'>
                Esforço (RPE · reps que sobraram)
              </p>
              <div className='grid grid-cols-4 gap-2'>
                {RPES.map(r => (
                  <Btn
                    key={r}
                    tone={
                      setEx.sets[setMenuAt[1]].rpe === r ? 'blue' : 'dark'
                    }
                    className='!flex-col !gap-0 !px-1'
                    onClick={() => {
                      const cur = setEx.sets[setMenuAt[1]].rpe
                      patchSet(setEx.uid, setMenuAt[1], {
                        rpe: cur === r ? null : r
                      })
                      setSetMenu(null)
                    }}
                  >
                    <span>{fmt(r)}</span>
                    <span className='text-xs text-[#a0a0a5]'>
                      RIR {fmt(10 - r)}
                    </span>
                  </Btn>
                ))}
              </div>
            </>
          )}
          <Btn
            tone='danger'
            onClick={() => {
              patch(setEx.uid, x => ({
                ...x,
                sets: x.sets.filter((_, j) => j !== setMenuAt[1])
              }))
              setSetMenu(null)
            }}
          >
            Remover série
          </Btn>
        </Sheet>
      )}

      {restFor && (
        <Sheet title='Descanso' onClose={() => setRestFor(null)}>
          <div className='grid grid-cols-3 gap-2'>
            {RESTS.map(r => (
              <Btn
                key={r}
                tone={find(restFor)?.rest === r ? 'blue' : 'dark'}
                onClick={() => {
                  patch(restFor, x => ({ ...x, rest: r }))
                  setRestFor(null)
                }}
              >
                {r ? formatClock(r) : 'Desligado'}
              </Btn>
            ))}
          </div>
        </Sheet>
      )}

      {noteFor && noteEx && (
        <Sheet
          top
          title={noteFor[1] === 'note' ? 'Nota fixa' : 'Nota deste treino'}
          onClose={() => setNoteFor(null)}
        >
          <textarea
            autoFocus
            rows={4}
            className={inputClass}
            value={noteEx[noteFor[1]] ?? ''}
            onChange={ev =>
              patch(noteEx.uid, x => ({
                ...x,
                [noteFor[1]]: ev.target.value
              }))
            }
          />
          <Btn tone='blue' onClick={() => setNoteFor(null)}>
            OK
          </Btn>
        </Sheet>
      )}

      {picker && (
        <ExercisePicker
          custom={custom}
          recent={recent}
          single={!!picker.replace}
          onClose={() => setPicker(null)}
          onCreate={onCreate}
          onDone={(list: LibExercise[]) => {
            if (picker.replace) {
              const [e] = list
              patch(picker.replace, x => ({
                ...x,
                name: e.name,
                muscle: e.muscle,
                kind: e.kind,
                note: '',
                sets: x.sets.map(s => ({ ...s, kg: null, done: false }))
              }))
            } else {
              onChange([...exercises, ...list.map(e => newEntry(e, uid()))])
            }
            setPicker(null)
          }}
        />
      )}
    </>
  )
}
