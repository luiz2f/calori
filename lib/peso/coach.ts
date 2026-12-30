import {
  dayOf,
  summarize,
  TZ,
  type WeightPoint
} from './rules'

const local = (iso: string) =>
  new Date(iso).toLocaleString('sv-SE', { timeZone: TZ }).slice(0, 16)

/** Formato enxuto do histórico de peso para a Coach API (leitura por IA). */
export function coachWeight(points: WeightPoint[], days: number) {
  const s = summarize(points)
  return {
    windowDays: days,
    current: s.latest
      ? {
          kg: s.latest.kg,
          at: local(s.latest.at),
          source: s.latest.source
        }
      : null,
    avg7Kg: s.avg7,
    prev7Kg: s.prev7,
    deltaVsPrevWeekKg: s.deltaKg,
    daily: s.days.map(d => ({ date: d.date, kg: d.kg, readings: d.n })),
    entries: [...points]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 30)
      .map(p => ({ at: local(p.at), kg: p.kg, source: p.source })),
    note:
      'kg do dia = média das pesagens do dia (Brasília). Leituras muito longe do ' +
      'peso recente (outra pessoa na balança) não são registradas. Pesagem de ' +
      'balança logo ao acordar é a mais comparável.',
    ...(points.length ? {} : { empty: true }),
    today: dayOf(new Date())
  }
}

