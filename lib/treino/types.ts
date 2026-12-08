export type SetType = 'normal' | 'warmup' | 'drop' | 'failure'

/** weight = kg + reps; reps = só reps (peso corporal); time = segundos */
export type Kind = 'weight' | 'reps' | 'time'

export type SetEntry = {
  type: SetType
  kg: number | null
  reps: number | null
  secs?: number | null
  rpe?: number | null
  repMin?: number | null
  repMax?: number | null
  done?: boolean
}

export type ExerciseEntry = {
  uid: string
  name: string
  muscle: string
  kind: Kind
  /** nota fixa da rotina (descanso | séries | RIR + dica) */
  note: string
  /** observação só deste treino */
  sessionNote?: string
  /** descanso em segundos; 0 = desligado */
  rest: number
  superset: number | null
  /** id do grupo de abdômen escolhido no dia; não vai para a rotina */
  abs?: string
  sets: SetEntry[]
}

export type Routine = {
  id: string
  name: string
  position: number
  exercises: ExerciseEntry[]
}

export type Workout = {
  id: string
  routineId: string | null
  title: string
  notes: string
  startedAt: string
  endedAt: string
  exercises: ExerciseEntry[]
}

export type CustomExercise = {
  id: string
  name: string
  muscle: string
  kind: Kind
}

export type State = {
  routines: Routine[]
  workouts: Workout[]
  exercises: CustomExercise[]
}

export type Op =
  | { op: 'putWorkout'; data: Workout }
  | { op: 'deleteWorkout'; id: string }
  | { op: 'putRoutine'; data: Routine }
  | { op: 'deleteRoutine'; id: string }
  | { op: 'putExercise'; data: CustomExercise }
