import { beforeAll, describe, expect, it } from 'vitest'
import type { ActivityKind } from '../content/types/npc'
import { balance } from '../balance'
import { village } from '../content/village'
import type { WorldState } from '../state/world'
import { createContext, step } from './engine'
import { hydrate } from './hydrate'
import { MINUTES_PER_DAY } from './time'

const DAYS = 30
const TICKS_PER_DAY = MINUTES_PER_DAY / 2
const SEEDS = [11, 222, 3333]
const KINDS: ActivityKind[] = ['work', 'rest', 'walk']
const ctx = createContext(village, 2)

type Stats = {
  /** Тактов в занятии каждого вида (идёт к цели или занят на месте). */
  ticks: Record<ActivityKind, number>
  /** Решений каждого вида; для rest и для решений при энергии < tiredBelow отдельно. */
  decisions: Record<ActivityKind, number>
  lowEnergyDecisions: number
  lowEnergyRests: number
  /** Такты в рабочих часах: всего и в работе. */
  workHourTicks: number
  workHourWorking: number
  workHourKinds: Record<ActivityKind, number>
  maxRun: number
}

const zeroKinds = (): Record<ActivityKind, number> => ({ work: 0, rest: 0, walk: 0 })

/** Мир без пожара живёт DAYS суток через настоящий step(); на каждом такте собирается статистика по жителям. */
function simulate(seed: number): Record<string, Stats> {
  const stats: Record<string, Stats> = {}
  const run: Record<string, { kind: ActivityKind | null; length: number }> = {}
  for (const def of village.npcs) {
    stats[def.id] = { ticks: zeroKinds(), decisions: zeroKinds(), lowEnergyDecisions: 0, lowEnergyRests: 0, workHourTicks: 0, workHourWorking: 0, workHourKinds: zeroKinds(), maxRun: 0 }
    run[def.id] = { kind: null, length: 0 }
  }
  let state = hydrate(ctx, null, seed)
  for (let i = 0; i < DAYS * TICKS_PER_DAY; i++) {
    const before = state
    state = step(state, ctx)
    const hour = (state.minutes % MINUTES_PER_DAY) / 60
    for (const def of village.npcs) {
      const s = stats[def.id]!
      const npc = state.npcs[def.id]!
      const prev = before.npcs[def.id]!.action
      const action = npc.action
      const inWorkHours = hour >= def.work.hours[0] && hour < def.work.hours[1]
      if (inWorkHours) {
        s.workHourTicks++
        if (action?.type === 'activity') s.workHourKinds[action.kind]++
        if (action?.type === 'activity' && action.kind === 'work') s.workHourWorking++
      }
      if (action?.type !== 'activity') continue
      s.ticks[action.kind]++
      const continuing = prev?.type === 'activity' && prev.target.x === action.target.x && prev.target.y === action.target.y && (action.path.length < prev.path.length || action.ticksLeft === prev.ticksLeft - 1)
      if (continuing) continue
      s.decisions[action.kind]++
      if (npc.energy < balance.activity.tiredBelow) {
        s.lowEnergyDecisions++
        if (action.kind === 'rest') s.lowEnergyRests++
      }
      const r = run[def.id]!
      r.length = r.kind === action.kind ? r.length + 1 : 1
      r.kind = action.kind
      s.maxRun = Math.max(s.maxRun, r.length)
    }
  }
  return stats
}

const total = (k: Record<ActivityKind, number>) => KINDS.reduce((sum, x) => sum + k[x], 0)
const timeShare = (s: Stats, kind: ActivityKind) => s.ticks[kind] / total(s.ticks)
const top = (k: Record<ActivityKind, number>) => KINDS.reduce((best, x) => (k[x] > k[best] ? x : best))
const pct = (x: number) => `${Math.round(x * 100)}%`

describe('воспроизводимость', () => {
  const run = (seed: number, ticks: number) => {
    let state = hydrate(ctx, null, seed)
    for (let i = 0; i < ticks; i++) state = step(state, ctx)
    return state
  }
  const trace = (seed: number, ticks: number) => {
    let state: WorldState = hydrate(ctx, null, seed)
    const out: string[] = []
    for (let i = 0; i < ticks; i++) {
      state = step(state, ctx)
      out.push(village.npcs.map((d) => `${state.npcs[d.id]!.action?.type === 'activity' ? (state.npcs[d.id]!.action as { kind: string }).kind : '-'}`).join(','))
    }
    return out.join('|')
  }

  it('два прогона из одного состояния и зерна за 2000 тактов совпадают', () => {
    expect(run(5, 2000)).toEqual(run(5, 2000))
  })

  it('перезапуск из сохранения (через JSON и hydrate) даёт то же будущее', () => {
    const saved = JSON.parse(JSON.stringify(run(5, 500))) as WorldState
    let a = saved
    let b = hydrate(ctx, saved)
    for (let i = 0; i < 40; i++) {
      a = step(a, ctx)
      b = step(b, ctx)
    }
    for (const def of village.npcs) {
      // после hydrate сбрасываются только walkTo/недостижимое: цели занятий и причины сохраняются
      const x = a.npcs[def.id]!.action
      const y = b.npcs[def.id]!.action
      if (x?.type === 'activity' && y?.type === 'activity') {
        expect(y.target).toEqual(x.target)
        expect(y.reason).toBe(x.reason)
      }
    }
    expect(b.tick).toBe(a.tick)
  })

  it('разные зёрна дают разные последовательности занятий', () => {
    expect(trace(1, 1500)).not.toBe(trace(2, 1500))
  })
})

describe(`${DAYS} суток без пожара, зёрна ${SEEDS.join(', ')}, настоящая деревня`, () => {
  const bySeed: Record<number, Record<string, Stats>> = {}
  beforeAll(() => {
    for (const seed of SEEDS) bySeed[seed] = simulate(seed)
    if (process.env.ACTIVITY_REPORT) {
      for (const seed of SEEDS) {
        for (const def of village.npcs) {
          const s = bySeed[seed]![def.id]!
          console.log(
            `зерно ${seed} ${def.id}: время work/rest/walk ${KINDS.map((k) => pct(timeShare(s, k))).join(' / ')}; решений ${KINDS.map((k) => s.decisions[k]).join('/')}; ` +
              `в рабочие часы занят занятиями ${KINDS.map((k) => `${k} ${pct(s.workHourKinds[k] / s.workHourTicks)}`).join(', ')}; работает ${pct(s.workHourWorking / s.workHourTicks)}; ` +
              `rest при e<${balance.activity.tiredBelow}: ${pct(s.lowEnergyRests / Math.max(1, s.lowEnergyDecisions))} (${s.lowEnergyRests}/${s.lowEnergyDecisions}); макс. подряд ${s.maxRun}`,
          )
        }
      }
    }
  })

  const each = (check: (s: Stats, id: string, seed: number) => void) => {
    for (const seed of SEEDS) for (const def of village.npcs) check(bySeed[seed]![def.id]!, def.id, seed)
  }

  it('Анна: в рабочие часы чаще всего работает (≥ 60% времени), при энергии < 60 отдыхает в ≥ 30% решений', () => {
    each((s, id, seed) => {
      if (id !== 'anna') return
      expect(top(s.workHourKinds), `зерно ${seed}`).toBe('work')
      expect(s.workHourWorking / s.workHourTicks, `зерно ${seed}`).toBeGreaterThanOrEqual(0.6)
      expect(s.lowEnergyRests / s.lowEnergyDecisions, `зерно ${seed}`).toBeGreaterThanOrEqual(0.3)
    })
  })

  // «Самое частое» — по числу решений: прогулка короткая (12 тактов), по времени её съедают более долгие занятия.
  it('Борис: чаще всего отдыхает, работает 25–60% своих часов', () => {
    each((s, id, seed) => {
      if (id !== 'boris') return
      expect(top(s.decisions), `зерно ${seed}`).toBe('rest')
      expect(s.workHourWorking / s.workHourTicks, `зерно ${seed}`).toBeGreaterThanOrEqual(0.25)
      expect(s.workHourWorking / s.workHourTicks, `зерно ${seed}`).toBeLessThanOrEqual(0.6)
    })
  })

  it('Вера: чаще всего гуляет', () => {
    each((s, id, seed) => {
      if (id === 'vera') expect(top(s.decisions), `зерно ${seed}`).toBe('walk')
    })
  })

  it('каждое занятие встречается у каждого, одно не повторяется больше 10 раз подряд', () => {
    each((s, id, seed) => {
      for (const k of KINDS) expect(s.decisions[k], `${id} ${k}, зерно ${seed}`).toBeGreaterThan(0)
      expect(s.maxRun, `${id}, зерно ${seed}`).toBeLessThanOrEqual(10)
    })
  })

  it('доли времени по зёрнам различаются не больше чем на 10 п.п.', () => {
    for (const def of village.npcs) {
      for (const k of KINDS) {
        const shares = SEEDS.map((seed) => timeShare(bySeed[seed]![def.id]!, k))
        expect(Math.max(...shares) - Math.min(...shares), `${def.id} ${k}`).toBeLessThanOrEqual(0.1)
      }
    }
  })
})
