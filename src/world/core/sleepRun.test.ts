import { beforeAll, describe, expect, it } from 'vitest'
import { village } from '../content/village'
import { createContext, step } from './engine'
import { hydrate } from './hydrate'
import { sleepersIn } from './sleep'
import { MINUTES_PER_DAY } from './time'

const DAYS = 60
const TICKS_PER_DAY = MINUTES_PER_DAY / 2
const HOUR = 60

type Start = { day: number; hour: number; outside: boolean }
type Run = {
  starts: Record<string, Start[]>
  maxZeroMinutes: Record<string, number>
  maxSleepers: number
  energyInRange: boolean
  houseFullEvents: number
  /** Самый долгий сон на улице, игровых минут. */
  maxOutsideMinutes: number
}

/** Прогон настоящей деревни через step(): все наблюдения собираются на каждом такте. */
function simulate(days: number): Run {
  const ctx = createContext(village, 2)
  const beds = village.buildings.find((b) => b.id === 'house')!.beds!
  const run: Run = { starts: {}, maxZeroMinutes: {}, maxSleepers: 0, energyInRange: true, houseFullEvents: 0, maxOutsideMinutes: 0 }
  const zeroTicks: Record<string, number> = {}
  const outsideSince: Record<string, number | null> = {}
  for (const def of village.npcs) {
    run.starts[def.id] = []
    run.maxZeroMinutes[def.id] = 0
    zeroTicks[def.id] = 0
    outsideSince[def.id] = null
  }
  let state = hydrate(ctx, null)
  for (let i = 0; i < days * TICKS_PER_DAY; i++) {
    const before = state
    state = step(state, ctx)
    run.maxSleepers = Math.max(run.maxSleepers, sleepersIn(state, 'house').length)
    if (run.maxSleepers > beds) throw new Error(`Занято больше мест, чем есть, на такте ${state.tick}`)
    for (const def of village.npcs) {
      const npc = state.npcs[def.id]!
      const prev = before.npcs[def.id]!
      if (!(npc.energy >= 0 && npc.energy <= 100)) run.energyInRange = false
      if (npc.action?.type === 'sleep' && prev.action?.type !== 'sleep') {
        const day = Math.floor(state.minutes / MINUTES_PER_DAY)
        const hour = (state.minutes % MINUTES_PER_DAY) / HOUR
        run.starts[def.id]!.push({ day, hour, outside: npc.action.place === null })
      }
      if (npc.sleepRetryAt > prev.sleepRetryAt) run.houseFullEvents++
      const outside = npc.action?.type === 'sleep' && npc.action.place === null
      if (outside && outsideSince[def.id] === null) outsideSince[def.id] = state.minutes
      if (!outside && outsideSince[def.id] !== null) {
        run.maxOutsideMinutes = Math.max(run.maxOutsideMinutes, state.minutes - outsideSince[def.id]!)
        outsideSince[def.id] = null
      }
      zeroTicks[def.id] = npc.energy === 0 ? zeroTicks[def.id]! + 1 : 0
      run.maxZeroMinutes[def.id] = Math.max(run.maxZeroMinutes[def.id]!, zeroTicks[def.id]! * ctx.minutesPerTick)
    }
  }
  return run
}

/** Доля полных суток (без первых и последних), в которые NPC заснул в часах [from, to). */
function share(run: Run, id: string, from: number, to: number): number {
  const full = Array.from({ length: DAYS - 2 }, (_, i) => i + 1)
  const hit = full.filter((day) => run.starts[id]!.some((s) => s.day === day && s.hour >= from && s.hour < to))
  return hit.length / full.length
}

describe(`${DAYS} игровых суток на настоящей деревне`, () => {
  let run: Run
  beforeAll(() => {
    run = simulate(DAYS)
    if (process.env.SLEEP_REPORT) {
      for (const def of village.npcs) {
        const starts = run.starts[def.id]!
        const hours = starts.map((s) => s.hour)
        console.log(
          `${def.id}: засыпаний ${starts.length}, на улице ${starts.filter((s) => s.outside).length}, ` +
            `часы ${Math.min(...hours).toFixed(1)}–${Math.max(...hours).toFixed(1)}, на нуле макс. ${run.maxZeroMinutes[def.id]} мин`,
        )
      }
      console.log(
        `Анна 20–23: ${share(run, 'anna', 20, 23)}, Вера 02–08: ${share(run, 'vera', 2, 8)}, дом полон: ${run.houseFullEvents}, самый долгий сон на улице ${run.maxOutsideMinutes / HOUR} ч`,
      )
    }
  })

  it('занятость не больше кроватей, энергия всегда в 0–100', () => {
    expect(run.maxSleepers).toBeLessThanOrEqual(2)
    expect(run.energyInRange).toBe(true)
  })

  it('никто не остаётся на нуле дольше двух игровых часов', () => {
    for (const [id, minutes] of Object.entries(run.maxZeroMinutes)) expect(minutes, id).toBeLessThanOrEqual(2 * HOUR)
  })

  it('каждый засыпает каждые игровые сутки и не больше трёх раз за сутки', () => {
    for (const def of village.npcs) {
      for (let day = 1; day < DAYS - 1; day++) {
        const count = run.starts[def.id]!.filter((s) => s.day === day).length
        expect(count, `${def.id}, день ${day + 1}`).toBeGreaterThanOrEqual(1)
        expect(count, `${def.id}, день ${day + 1}`).toBeLessThanOrEqual(3)
      }
    }
  })

  it('сон на улице — только дрёма: не дольше 6 игровых часов', () => {
    expect(run.maxOutsideMinutes).toBeLessThanOrEqual(6 * HOUR)
  })

  it('Анна засыпает с 20:00 до 23:00 не реже чем в 90% дней', () => {
    expect(share(run, 'anna', 20, 23)).toBeGreaterThanOrEqual(0.9)
  })

  it('Вера засыпает с 02:00 до 08:00 не реже чем в 80% дней', () => {
    expect(share(run, 'vera', 2, 8)).toBeGreaterThanOrEqual(0.8)
  })

  it('Борис засыпает минимум в трёх четвертях суток', () => {
    const quarters = new Set(run.starts.boris!.map((s) => Math.floor(s.hour / 6)))
    expect(quarters.size).toBeGreaterThanOrEqual(3)
  })

  it('дом бывает полон: хотя бы раз кто-то пришёл и не нашёл места', () => {
    expect(run.houseFullEvents).toBeGreaterThan(0)
  })
})
