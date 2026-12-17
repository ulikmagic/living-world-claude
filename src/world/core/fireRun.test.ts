import { beforeAll, describe, expect, it } from 'vitest'
import { isReactingToFire } from '../actions/reactToFire'
import { balance } from '../balance'
import { village } from '../content/village'
import type { NpcState } from '../state/npc'
import type { WorldState } from '../state/world'
import { createContext, step } from './engine'
import { igniteFire } from './fire'
import { hydrate } from './hydrate'
import { MINUTES_PER_DAY } from './time'

const DAYS = 30
const TICKS_PER_DAY = MINUTES_PER_DAY / 2
/** Поджог каждые 97 тактов: шаг не кратен суткам, поэтому моменты разбегаются по всем часам. */
const IGNITE_EVERY = 97
const AFTER_TICKS = TICKS_PER_DAY
const MAX_STANDING_TICKS = 60

type FireRun = {
  hour: number
  /** Сколько тактов длился пожар (от поджога до исчезновения из состояния). */
  duration: number
  /** Такт замечания первым жителем, считая от поджога; null — никто не заметил. */
  firstNoticeAfter: number | null
  noticedBy: string[]
  helpedBy: string[]
  /** Сколько раз каждый житель начал реагировать (из «не реагирует» в «реагирует»). */
  reactionStarts: Record<string, number>
  /** Самое долгое стояние на месте по одному решению за сутки после пожара (без спящих и реакции на пожар). */
  maxStanding: number
}

const ctx = createContext(village, 2)
const hourOf = (s: WorldState) => (s.minutes % MINUTES_PER_DAY) / 60

/** Поджигает мир в состоянии `start` и ведёт его через настоящий step() до конца пожара и ещё сутки. */
function burn(start: WorldState): FireRun {
  const lit = igniteFire(start, village, 'bakery')
  if (!lit.ok) throw new Error('не загорелось')
  let state = lit.state
  const run: FireRun = { hour: hourOf(start), duration: 0, firstNoticeAfter: null, noticedBy: [], helpedBy: [], reactionStarts: {}, maxStanding: 0 }
  for (const def of village.npcs) run.reactionStarts[def.id] = 0
  for (let t = 1; state.fire; t++) {
    const before = state
    state = step(state, ctx)
    run.duration = t
    if (state.fire) {
      run.noticedBy = state.fire.noticedBy
      run.helpedBy = state.fire.helpedBy
      if (run.firstNoticeAfter === null && run.noticedBy.length > 0) run.firstNoticeAfter = t
    }
    for (const def of village.npcs) {
      if (!isReactingToFire(before.npcs[def.id]!.action) && isReactingToFire(state.npcs[def.id]!.action)) run.reactionStarts[def.id]!++
    }
  }
  const standing: Record<string, number> = {}
  for (let t = 0; t < AFTER_TICKS; t++) {
    const before = state
    state = step(state, ctx)
    for (const def of village.npcs) {
      const prev = before.npcs[def.id]!
      const npc = state.npcs[def.id]!
      const free = npc.action !== null && npc.action.type !== 'sleep' && npc.action.type !== 'reactToFire'
      const still = free && npc.pos.x === prev.pos.x && npc.pos.y === prev.pos.y
      // Несколько занятий подряд на одном месте — норма (повтор лишь штрафуется): считаем стояние по одному решению, новое решение обнуляет счёт.
      standing[def.id] = still && !isNewDecision(before.npcs[def.id]!.action, npc.action) ? (standing[def.id] ?? 0) + 1 : 0
      run.maxStanding = Math.max(run.maxStanding, standing[def.id]!)
    }
  }
  return run
}

/** Начал ли житель новое решение: действие не продолжает прежнее (занятие: тот же путь к цели и на такт меньше). */
function isNewDecision(prev: NpcState['action'], next: NpcState['action']): boolean {
  if (prev?.type === 'activity' && next?.type === 'activity') return !(next.target.x === prev.target.x && next.target.y === prev.target.y && next.kind === prev.kind && next.ticksLeft <= prev.ticksLeft && prev.ticksLeft - next.ticksLeft <= 1)
  if (prev?.type === 'idle' && next?.type === 'idle') return next.ticksLeft >= prev.ticksLeft
  return true
}

/** Мир живёт DAYS суток; в моменты поджога снимок отдаётся в burn(). Состояния неизменяемы, поэтому ветки не мешают друг другу. */
function simulate(): FireRun[] {
  const runs: FireRun[] = []
  let state = hydrate(ctx, null)
  for (let i = 0; i < DAYS * TICKS_PER_DAY; i++) {
    state = step(state, ctx)
    if (i >= TICKS_PER_DAY && i % IGNITE_EVERY === 0) runs.push(burn(state))
  }
  return runs
}

const percentile = (values: number[], p: number) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))]!
const share = (runs: FireRun[], pred: (r: FireRun) => boolean) => (runs.length ? runs.filter(pred).length / runs.length : 0)
const isDay = (r: FireRun) => r.hour >= 7 && r.hour < 20
const isNight = (r: FireRun) => r.hour >= 22 || r.hour < 3

describe(`${DAYS} игровых суток, поджоги каждые ${IGNITE_EVERY} тактов, настоящая деревня`, () => {
  let runs: FireRun[]
  beforeAll(() => {
    runs = simulate()
    if (process.env.FIRE_REPORT) {
      const pct = (x: number) => `${Math.round(x * 100)}%`
      const day = runs.filter(isDay)
      const night = runs.filter(isNight)
      const row = (label: string, set: FireRun[]) =>
        console.log(
          `${label}: пожаров ${set.length}, первая реакция p90 ${percentile(set.filter((r) => r.firstNoticeAfter !== null).map((r) => r.firstNoticeAfter!), 0.9)}, ` +
            ['anna', 'boris', 'vera'].map((id) => `${id} ${pct(share(set, (r) => r.noticedBy.includes(id)))}`).join(' / ') +
            `, все трое ${pct(share(set, (r) => r.noticedBy.length === 3))}, Анна тушит ${pct(share(set, (r) => r.helpedBy.includes('anna')))}, ` +
            `длительность медиана ${percentile(set.map((r) => r.duration), 0.5)}, макс. стояние ${Math.max(...set.map((r) => r.maxStanding))}, ` +
            `реакций >1: ${set.filter((r) => Object.values(r.reactionStarts).some((n) => n > 1)).length}`,
        )
      row('сутки', runs)
      row('7–20 ч', day)
      row('22–3 ч', night)
    }
  })

  it('поджогов достаточно и они приходятся на все часы суток', () => {
    expect(runs.length).toBeGreaterThan(100)
    expect(new Set(runs.map((r) => Math.floor(r.hour))).size).toBeGreaterThanOrEqual(20)
  })

  it('каждый пожар заканчивается не позже чем через burnTicks + smokeTicks тактов', () => {
    for (const r of runs) expect(r.duration, `поджог в ${r.hour.toFixed(1)} ч`).toBeLessThanOrEqual(balance.fire.burnTicks + balance.fire.smokeTicks)
  })

  it('житель начинает реакцию не больше одного раза за пожар', () => {
    for (const r of runs) for (const [id, n] of Object.entries(r.reactionStarts)) expect(n, `${id}, поджог в ${r.hour.toFixed(1)} ч`).toBeLessThanOrEqual(1)
  })

  it('при поджоге в 7–20 ч Анна тушит не реже чем в 95% случаев', () => {
    expect(share(runs.filter(isDay), (r) => r.helpedBy.includes('anna'))).toBeGreaterThanOrEqual(0.95)
  })

  it('за сутки после пожара ни одно решение не держит жителя на месте дольше 60 тактов', () => {
    for (const r of runs) expect(r.maxStanding, `поджог в ${r.hour.toFixed(1)} ч`).toBeLessThanOrEqual(MAX_STANDING_TICKS)
  })
})
