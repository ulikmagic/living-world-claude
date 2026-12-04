import { balance } from '../balance'

export const MINUTES_PER_DAY = 24 * 60
/** Мир стартует в первый день в час из balance.time.startHour. */
export const START_MINUTES = balance.time.startHour * 60

export function clockOf(minutes: number) {
  const inDay = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  return {
    day: Math.floor(minutes / MINUTES_PER_DAY) + 1,
    hour: Math.floor(inDay / 60),
    minute: inDay % 60,
  }
}

export function formatClock(minutes: number): string {
  const { day, hour, minute } = clockOf(minutes)
  return `День ${day} · ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/** Освещённость: 1 — день, 0 — ночь. Часы рассвета и заката — в balance.time. */
export function daylight(minutes: number): number {
  const { hour, minute } = clockOf(minutes)
  const h = hour + minute / 60
  const [dawnStart, dawnEnd] = balance.time.dawn
  const [duskStart, duskEnd] = balance.time.dusk
  if (h >= dawnEnd && h < duskStart) return 1
  if (h >= dawnStart && h < dawnEnd) return (h - dawnStart) / (dawnEnd - dawnStart)
  if (h >= duskStart && h < duskEnd) return 1 - (h - duskStart) / (duskEnd - duskStart)
  return 0
}
