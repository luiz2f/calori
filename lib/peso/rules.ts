/**
 * Regras do histórico de peso. Puro (sem banco): usado no servidor, no app e
 * nos testes.
 *
 * A balança fica em casa e outra pessoa pode subir nela. Uma leitura só entra
 * se estiver perto do que o usuário vinha pesando; a tolerância cresce com os
 * dias sem pesagem, porque o peso real anda, mas devagar.
 */

export const TZ = 'America/Sao_Paulo'

/** Fora disso nem é peso de gente (ou a balança mandou outra unidade). */
export const MIN_KG = 20
export const MAX_KG = 400

/** Diferença aceita no mesmo dia: oscilação normal de água, comida, banheiro. */
export const BASE_TOLERANCE_KG = 2
/** Quanto a tolerância cresce por dia sem pesagem... */
export const TOLERANCE_PER_DAY_KG = 0.25
/** ...até este teto: mais de 4 kg longe da referência é outra pessoa. */
export const MAX_TOLERANCE_KG = 4

/** Quantas pesagens aceitas mais próximas formam a referência (mediana). */
export const REFERENCE_SIZE = 5

export type Reading = { kg: number; at: Date }

export type Judgement =
  | { ok: true; referenceKg: number | null; toleranceKg: number | null }
  | {
      ok: false
      reason: 'out_of_range' | 'far_from_recent'
      referenceKg: number | null
      diffKg: number | null
      toleranceKg: number | null
    }

const DAY_MS = 86_400_000

export const round1 = (n: number) => Math.round(n * 10) / 10
export const round2 = (n: number) => Math.round(n * 100) / 100

export function toleranceKg(gapDays: number): number {
  return Math.min(
    MAX_TOLERANCE_KG,
    BASE_TOLERANCE_KG + TOLERANCE_PER_DAY_KG * Math.max(0, gapDays)
  )
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/**
 * Referência para uma pesagem em `at`: mediana das pesagens aceitas mais
 * próximas no tempo (antes ou depois: a balança pode mandar atrasado) e a
 * distância em dias até a mais próxima.
 */
export function referenceFor(
  accepted: Reading[],
  at: Date
): { kg: number; gapDays: number } | null {
  if (!accepted.length) return null
  const t = at.getTime()
  const near = [...accepted]
    .sort((a, b) => Math.abs(a.at.getTime() - t) - Math.abs(b.at.getTime() - t))
    .slice(0, REFERENCE_SIZE)
  return {
    kg: median(near.map(r => r.kg)),
    gapDays: Math.abs(near[0].at.getTime() - t) / DAY_MS
  }
}

/**
 * Decide se uma leitura da balança é do usuário.
 * `profileKg`: peso do perfil, usado só enquanto não há nenhuma pesagem.
 */
export function judge(
  kg: number,
  at: Date,
  accepted: Reading[],
  profileKg?: number | null
): Judgement {
  if (!Number.isFinite(kg) || kg < MIN_KG || kg > MAX_KG) {
    return {
      ok: false,
      reason: 'out_of_range',
      referenceKg: null,
      diffKg: null,
      toleranceKg: null
    }
  }
  let ref = referenceFor(accepted, at)
  if (!ref && profileKg && profileKg > 0) {
    // perfil pode estar velho: tolerância máxima
    ref = { kg: profileKg, gapDays: Infinity }
  }
  if (!ref) return { ok: true, referenceKg: null, toleranceKg: null }

  const tol = toleranceKg(ref.gapDays)
  const diff = kg - ref.kg
  if (Math.abs(diff) > tol) {
    return {
      ok: false,
      reason: 'far_from_recent',
      referenceKg: round1(ref.kg),
      diffKg: round1(diff),
      toleranceKg: round1(tol)
    }
  }
  return { ok: true, referenceKg: round1(ref.kg), toleranceKg: round1(tol) }
}

/* ------------------------------ resumo ------------------------------ */

export type WeightPoint = { id: string; kg: number; at: string; source: string }

/** Dia local (Brasília) de um instante: AAAA-MM-DD. */
export const dayOf = (iso: string | Date) =>
  new Date(iso).toLocaleDateString('sv-SE', { timeZone: TZ })

export type DayWeight = { date: string; kg: number; n: number }

/** Uma linha por dia (média das pesagens do dia), da mais antiga para a mais nova. */
export function dailyMeans(points: WeightPoint[]): DayWeight[] {
  const byDay = new Map<string, number[]>()
  for (const p of points) {
    const d = dayOf(p.at)
    byDay.set(d, [...(byDay.get(d) ?? []), p.kg])
  }
  return [...byDay]
    .map(([date, kgs]) => ({
      date,
      kg: round2(kgs.reduce((a, b) => a + b, 0) / kgs.length),
      n: kgs.length
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T12:00:00Z`) + n * DAY_MS)
    .toISOString()
    .slice(0, 10)

/**
 * Média dos dias numa janela de 7 dias que termina em `endDay` (inclusive) e a
 * da janela anterior. Dia sem pesagem não conta.
 */
export function weeklyAverages(days: DayWeight[], endDay: string) {
  const mean = (from: string, to: string) => {
    const w = days.filter(d => d.date >= from && d.date <= to)
    return w.length ? round1(w.reduce((a, d) => a + d.kg, 0) / w.length) : null
  }
  const avg7 = mean(addDays(endDay, -6), endDay)
  const prev7 = mean(addDays(endDay, -13), addDays(endDay, -7))
  return {
    avg7,
    prev7,
    deltaKg: avg7 != null && prev7 != null ? round1(avg7 - prev7) : null
  }
}

export function summarize(points: WeightPoint[]) {
  const sorted = [...points].sort((a, b) => b.at.localeCompare(a.at))
  const days = dailyMeans(points)
  const latest = sorted[0] ?? null
  return {
    latest,
    days,
    ...weeklyAverages(days, latest ? dayOf(latest.at) : '1970-01-01')
  }
}
