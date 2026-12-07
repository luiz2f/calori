export function toInt(
  value: string | null,
  fallback: number,
  min: number,
  max: number
) {
  const n = value === null ? NaN : Number.parseInt(value, 10)
  if (!Number.isFinite(n)) return fallback
  return Math.min(Math.max(n, min), max)
}
