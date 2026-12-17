import { describe, expect, it } from 'vitest'
import { planActivity } from '../actions/planActivity'
import { balance } from '../balance'
import { village } from '../content/village'
import { createContext } from '../core/engine'
import { hydrate } from '../core/hydrate'
import { placePosition } from '../core/places'
import { routineSystem } from './routine'

const ctx = createContext(village, 2)
const def = (id: string) => village.npcs.find((n) => n.id === id)!
const at = (hour: number) => hour * 60

describe('routine: порядок решений', () => {
  it('свободный житель получает занятие', () => {
    const state = hydrate(ctx, null, 1)
    state.minutes = at(10)
    routineSystem(state, ctx)
    expect(state.npcs.anna!.action?.type).toBe('activity')
    expect(state.npcs.anna!.lastActivity).not.toBeNull()
  })

  it('занятого жителя не трогает', () => {
    const state = hydrate(ctx, null, 1)
    state.npcs.anna!.action = { type: 'idle', ticksLeft: 3 }
    routineSystem(state, ctx)
    expect(state.npcs.anna!.action).toEqual({ type: 'idle', ticksLeft: 3 })
  })

  it('измотанный ложится спать, а не выбирает занятие', () => {
    const state = hydrate(ctx, null, 1)
    state.minutes = at(10)
    state.npcs.boris!.energy = balance.sleep.critical
    routineSystem(state, ctx)
    expect(state.npcs.boris!.action).toMatchObject({ type: 'sleep' })
  })
})

describe('сброс прошлого занятия', () => {
  it('сон и реакция на пожар обнуляют lastActivity и серию', () => {
    const sleeper = hydrate(ctx, null, 1)
    sleeper.minutes = at(10)
    sleeper.npcs.boris!.energy = balance.sleep.critical
    sleeper.npcs.boris!.lastActivity = 'rest'
    sleeper.npcs.boris!.lastActivityStreak = 3
    routineSystem(sleeper, ctx)
    expect(sleeper.npcs.boris!.lastActivity).toBeNull()
    expect(sleeper.npcs.boris!.lastActivityStreak).toBe(0)

    const fire = hydrate(ctx, null, 1)
    fire.minutes = at(10)
    fire.fire = { buildingId: 'bakery', left: 100, smokeLeft: 20, noticedBy: ['anna'], helpedBy: [] }
    fire.npcs.anna!.lastActivity = 'work'
    fire.npcs.anna!.lastActivityStreak = 2
    routineSystem(fire, ctx)
    expect(fire.npcs.anna!.action?.type === 'reactToFire' || fire.npcs.anna!.action?.type === 'walkTo').toBe(true)
    expect(fire.npcs.anna!.lastActivity).toBeNull()
    expect(fire.npcs.anna!.lastActivityStreak).toBe(0)
  })

  it('первое решение после сна никогда не «надоело прежнее»', () => {
    for (let tick = 0; tick < 400; tick++) {
      for (const id of ['anna', 'boris', 'vera']) {
        const state = hydrate(ctx, null, 1)
        state.tick = tick
        state.minutes = at(10)
        const npc = state.npcs[id]!
        npc.lastActivity = 'work'
        npc.lastActivityStreak = 2
        npc.energy = balance.sleep.critical
        routineSystem(state, ctx) // измотанный ложится: прошлое занятие забыто
        expect(npc.action?.type).toBe('sleep')
        npc.action = null // проснулся
        npc.energy = 70
        routineSystem(state, ctx)
        const action = state.npcs[id]!.action
        if (action?.type === 'activity') expect(action.reason).not.toBe('bored')
      }
    }
  })
})

describe('planActivity: очки и причина', () => {
  const plan = (id: string, hour: number, energy: number, tick: number, seed = 1, last: 'work' | 'rest' | 'walk' | null = null) => {
    const state = hydrate(ctx, null, seed)
    state.tick = tick
    state.minutes = at(hour)
    state.npcs[id]!.energy = energy
    state.npcs[id]!.lastActivity = last
    return { state, action: planActivity(state, def(id), state.npcs[id]!, ctx) }
  }

  it('работа доступна только в рабочие часы', () => {
    for (let tick = 0; tick < 200; tick++) {
      const { action } = plan('anna', 20, 90, tick)
      expect(action).not.toMatchObject({ kind: 'work' })
    }
  })

  it('длительность на месте в пределах базы ± разброс, не больше 50 тактов', () => {
    for (let tick = 0; tick < 300; tick++) {
      const { action } = plan('vera', 13, 70, tick)
      if (action.type !== 'activity') continue
      const base = balance.activity.ticks[action.kind]
      expect(action.ticksLeft).toBeGreaterThanOrEqual(Math.round(base * (1 - balance.activity.spread)))
      expect(action.ticksLeft).toBeLessThanOrEqual(Math.round(base * (1 + balance.activity.spread)))
    }
  })

  it('цель отдыха и работы — их места, путь ведёт к цели', () => {
    const kinds = new Set<string>()
    for (let tick = 0; tick < 300; tick++) {
      const { action, state } = plan('anna', 10, 50, tick)
      if (action.type !== 'activity' || action.kind === 'walk') continue
      kinds.add(action.kind)
      const place = action.kind === 'work' ? 'bakery' : 'house'
      expect(action.place).toBe(place)
      expect(action.target).toEqual(placePosition(village, place))
      const end = action.path.at(-1) ?? state.npcs.anna!.pos
      expect(end).toEqual(action.target)
    }
    expect(kinds).toEqual(new Set(['work', 'rest']))
  })

  it('прогулка идёт в проходимый достижимый тайл не ближе walkMinDistance', () => {
    let walks = 0
    for (let tick = 0; tick < 300; tick++) {
      const { action, state } = plan('vera', 9, 90, tick)
      if (action.type !== 'activity' || action.kind !== 'walk' || action.place !== null) continue
      walks++
      const pos = state.npcs.vera!.pos
      expect(Math.abs(action.target.x - pos.x) + Math.abs(action.target.y - pos.y)).toBeGreaterThanOrEqual(balance.activity.walkMinDistance)
      expect(action.path.length).toBeGreaterThan(0)
    }
    expect(walks).toBeGreaterThan(30)
  })

  it('отдых при энергии < 60: ниже «нормального» уровня — tired, от 40 до 59 — unwind, никогда whim или bored', () => {
    const seen = new Set<string>()
    for (const [energy, expected] of [[30, 'tired'], [39, 'tired'], [40, 'unwind'], [59, 'unwind']] as const) {
      for (let tick = 0; tick < 600; tick++) {
        for (const id of ['anna', 'boris', 'vera']) {
          const { action } = plan(id, 9, energy, tick, 1, tick % 2 ? 'walk' : 'rest')
          if (action.type !== 'activity' || action.kind !== 'rest') continue
          expect(action.reason, `${id}, энергия ${energy}`).toBe(expected)
          seen.add(expected)
        }
      }
    }
    expect(seen).toEqual(new Set(['tired', 'unwind']))
  })

  it('«усталость» не бывает при энергии ≥ 40, при высокой энергии отдых — whim/bored/character', () => {
    for (let tick = 0; tick < 600; tick++) {
      const { action } = plan('boris', 9, 80, tick, 1, 'walk')
      if (action.type === 'activity') expect(['tired', 'unwind']).not.toContain(action.reason)
    }
  })

  it('причина bored: прошлое занятие без штрафа лучше выбранного', () => {
    let bored = 0
    for (let tick = 0; tick < 400; tick++) {
      const { action } = plan('anna', 10, 90, tick, 1, 'work')
      if (action.type === 'activity' && action.reason === 'bored') {
        bored++
        expect(action.kind).not.toBe('work')
      }
    }
    expect(bored).toBeGreaterThan(0)
  })

  it('причина whim: очки выбранного меньше половины лучшего', () => {
    let whim = 0
    for (let tick = 0; tick < 1000; tick++) {
      const { action } = plan('anna', 10, 90, tick)
      if (action.type === 'activity' && action.reason === 'whim') {
        whim++
        expect(action.kind).not.toBe('work')
      }
    }
    expect(whim).toBeGreaterThan(0)
  })

  it('цель недостижима — ждёт, прошлое занятие не меняется', () => {
    const state = hydrate(ctx, null, 1)
    state.minutes = at(10)
    state.npcs.anna!.lastActivity = 'rest'
    const blocked = { ...ctx, grid: { ...ctx.grid, blocked: new Uint8Array(ctx.grid.blocked).fill(1) } }
    const action = planActivity(state, def('anna'), state.npcs.anna!, blocked)
    expect(action).toEqual({ type: 'idle', ticksLeft: balance.routine.idleWhenUnreachable })
    expect(state.npcs.anna!.lastActivity).toBe('rest')
  })
})
