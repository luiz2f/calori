import { json, withCoachAuth } from '@/lib/coach-api/auth'
import { searchFoods } from '@/lib/coach-api/queries'
import { serializeFood } from '@/lib/coach-api/serialize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DEFAULT_LIMIT = 100
const MAX_LIMIT = 500

function toInt(value: string | null, fallback: number, min: number, max: number) {
  const n = value === null ? NaN : Number.parseInt(value, 10)
  if (!Number.isFinite(n)) return fallback
  return Math.min(Math.max(n, min), max)
}

// GET /api/coach/v1/foods?q=&limit=&offset= -> alimentos base + do usuário
export const GET = withCoachAuth(async (req, { userId }) => {
  const sp = new URL(req.url).searchParams
  const q = sp.get('q')?.trim().slice(0, 100) || undefined
  const limit = toInt(sp.get('limit'), DEFAULT_LIMIT, 1, MAX_LIMIT)
  const offset = toInt(sp.get('offset'), 0, 0, 1_000_000)
  const { items, total } = await searchFoods(userId, { q, limit, offset })
  return json({
    items: items.map(serializeFood),
    total,
    limit,
    offset,
    nextOffset: offset + items.length < total ? offset + items.length : null
  })
})
