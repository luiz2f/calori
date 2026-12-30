import {
  dailyMeans,
  judge,
  referenceFor,
  summarize,
  toleranceKg,
  weeklyAverages
} from '@/lib/peso/rules'

const at = (s: string) => new Date(s)
const r = (kg: number, s: string) => ({ kg, at: at(s) })

describe('tolerância', () => {
  it('2 kg no mesmo dia, cresce 0,25/dia, teto 4', () => {
    expect(toleranceKg(0)).toBe(2)
    expect(toleranceKg(4)).toBe(3)
    expect(toleranceKg(8)).toBe(4)
    expect(toleranceKg(60)).toBe(4)
  })
})

describe('referenceFor', () => {
  it('mediana das pesagens mais próximas, nos dois sentidos', () => {
    const list = [
      r(80, '2026-12-01T10:00:00Z'),
      r(81, '2026-12-02T10:00:00Z'),
      r(79, '2026-12-03T10:00:00Z')
    ]
    const ref = referenceFor(list, at('2026-12-03T22:00:00Z'))!
    expect(ref.kg).toBe(80)
    expect(ref.gapDays).toBeCloseTo(0.5, 1)
    expect(referenceFor([], at('2026-12-03T22:00:00Z'))).toBeNull()
  })
})

describe('judge', () => {
  const week = [
    r(80.2, '2026-12-20T10:00:00Z'),
    r(79.8, '2026-12-21T10:00:00Z'),
    r(80.0, '2026-12-22T10:00:00Z')
  ]

  it('aceita oscilação normal', () => {
    expect(judge(80.9, at('2026-12-23T10:00:00Z'), week).ok).toBe(true)
  })

  it('recusa outra pessoa (+10 kg e −25 kg)', () => {
    const a = judge(90, at('2026-12-23T10:00:00Z'), week)
    expect(a.ok).toBe(false)
    if (!a.ok) {
      expect(a.reason).toBe('far_from_recent')
      expect(a.referenceKg).toBe(80)
      expect(a.diffKg).toBe(10)
    }
    expect(judge(55, at('2026-12-23T10:00:00Z'), week).ok).toBe(false)
  })

  it('3 kg em 2 dias é demais; depois de semanas ainda vale o teto de 4 kg', () => {
    expect(judge(83.1, at('2026-12-24T10:00:00Z'), week).ok).toBe(false)
    expect(judge(83.5, at('2027-01-30T10:00:00Z'), week).ok).toBe(true)
    expect(judge(84.5, at('2027-01-30T10:00:00Z'), week).ok).toBe(false)
  })

  it('sem histórico usa o peso do perfil; sem nada, aceita', () => {
    expect(judge(95, at('2026-12-23T10:00:00Z'), [], 80).ok).toBe(false)
    expect(judge(82, at('2026-12-23T10:00:00Z'), [], 80).ok).toBe(true)
    expect(judge(95, at('2026-12-23T10:00:00Z'), [], 0).ok).toBe(true)
  })

  it('fora de 20–400 kg nunca entra', () => {
    expect(judge(0, at('2026-12-23T10:00:00Z'), []).ok).toBe(false)
    expect(judge(800, at('2026-12-23T10:00:00Z'), []).ok).toBe(false)
  })
})

describe('resumo', () => {
  const pt = (id: string, kg: number, at: string) => ({
    id,
    kg,
    at,
    source: 'scale'
  })
  it('média por dia local (Brasília) e médias de 7 dias', () => {
    const points = [
      // 01:00 UTC ainda é o dia anterior em Brasília
      pt('a', 80, '2026-12-10T01:00:00Z'),
      pt('b', 82, '2026-12-09T20:00:00Z'),
      pt('c', 79, '2026-12-03T12:00:00Z'),
      pt('d', 79, '2026-12-16T12:00:00Z')
    ]
    const days = dailyMeans(points)
    expect(days.map(d => d.date)).toEqual(['2026-12-03', '2026-12-09', '2026-12-16'])
    expect(days[1]).toEqual({ date: '2026-12-09', kg: 81, n: 2 })

    const s = summarize(points)
    expect(s.latest?.id).toBe('d')
    expect(s.avg7).toBe(79)
    expect(s.prev7).toBe(80)
    expect(s.deltaKg).toBe(-1)
    expect(weeklyAverages([], '2026-12-16').avg7).toBeNull()
  })
})
