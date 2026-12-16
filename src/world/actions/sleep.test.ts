import { describe, expect, it } from 'vitest'
import { balance } from '../balance'
import { village } from '../content/village'
import { createContext, step } from '../core/engine'
import { hydrate } from '../core/hydrate'
import { placePosition } from '../core/places'
import { sleepersIn } from '../core/sleep'
import { routineSystem } from '../systems/routine'
import { planSleep } from './sleep'

const ctx = createContext(village, 2)
const hours = (h: number) => h * 60
const frog = placePosition(village, 'frog')!

/** Новый мир: все трое стоят у двери общего дома, нужные поля меняет сам тест. */
const fresh = () => {
  const state = hydrate(ctx, null)
  state.tick = 100
  state.minutes = hours(12)
  return state
}
const decide = (state: ReturnType<typeof fresh>, id: 'anna' | 'boris' | 'vera') =>
  planSleep(state, village.npcs.find((n) => n.id === id)!, state.npcs[id]!, ctx)

describe('решение лечь', () => {
  it('бодрый днём не ложится', () => {
    const state = fresh()
    expect(decide(state, 'anna')).toBeNull()
    expect(state.npcs.anna!.sleepRetryAt).toBe(0)
  })

  it('в окне сна у двери ложится в доме', () => {
    const state = fresh()
    state.minutes = hours(23)
    expect(decide(state, 'anna')).toEqual({ type: 'sleep', place: 'house' })
  })

  it('энергия ниже urgeAt: Борис без окна ложится ниже порога и не ложится выше', () => {
    const urgeAt = village.npcs.find((n) => n.id === 'boris')!.sleep.urgeAt
    const state = fresh()
    state.npcs.boris!.energy = urgeAt + 1
    expect(decide(state, 'boris')).toBeNull()
    state.npcs.boris!.energy = urgeAt - 1
    expect(decide(state, 'boris')).toEqual({ type: 'sleep', place: 'house' })
  })

  it('не у двери идёт к дому, чтобы лечь', () => {
    const state = fresh()
    state.npcs.boris!.pos = { ...frog }
    state.npcs.boris!.energy = 15
    const action = decide(state, 'boris')
    expect(action).toMatchObject({ type: 'walkTo', place: 'house', purpose: 'sleep' })
    expect(action?.type === 'walkTo' && action.path.length).toBeGreaterThan(0)
  })

  it('на нуле энергии первое же решение — идти спать', () => {
    const state = fresh()
    state.npcs.boris!.pos = { ...frog }
    state.npcs.boris!.energy = 0
    expect(decide(state, 'boris')).toMatchObject({ type: 'walkTo', purpose: 'sleep' })
  })

  it('дом полон: некритичный откладывает попытку и выбирает занятие', () => {
    const state = fresh()
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    state.npcs.vera!.action = { type: 'sleep', place: 'house' }
    state.npcs.boris!.energy = 15
    expect(decide(state, 'boris')).toBeNull()
    expect(state.npcs.boris!.sleepRetryAt).toBe(state.tick + balance.sleep.retryTicks)
  })

  it('дом полон и энергия критична: спит на улице, где стоит', () => {
    const state = fresh()
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    state.npcs.vera!.action = { type: 'sleep', place: 'house' }
    state.npcs.boris!.energy = balance.sleep.critical
    expect(decide(state, 'boris')).toEqual({ type: 'sleep', place: null })
  })

  it('до повтора не пытается снова, но критичность повтор игнорирует', () => {
    const state = fresh()
    state.npcs.boris!.energy = 15
    state.npcs.boris!.sleepRetryAt = state.tick + 5
    expect(decide(state, 'boris')).toBeNull()
    state.tick += 5
    expect(decide(state, 'boris')).toEqual({ type: 'sleep', place: 'house' })

    state.npcs.boris!.sleepRetryAt = state.tick + 50
    state.npcs.boris!.energy = 5
    expect(decide(state, 'boris')).toEqual({ type: 'sleep', place: 'house' })
  })

  it('путь к дому недоступен: критичный спит на месте, остальной повторяет попытку позже', () => {
    const blocked = { ...ctx, grid: { ...ctx.grid, blocked: new Uint8Array(ctx.grid.blocked).fill(1) } }
    const state = fresh()
    const boris = village.npcs.find((n) => n.id === 'boris')!
    state.npcs.boris!.pos = { ...frog }
    state.npcs.boris!.energy = 15
    expect(planSleep(state, boris, state.npcs.boris!, blocked)).toBeNull()
    expect(state.npcs.boris!.sleepRetryAt).toBe(state.tick + balance.sleep.retryTicks)

    state.npcs.boris!.energy = 5
    expect(planSleep(state, boris, state.npcs.boris!, blocked)).toEqual({ type: 'sleep', place: null })
  })
})

describe('конкуренция за кровать', () => {
  it('двое у двери на последнее место: достаётся первому по порядку жителей', () => {
    const state = fresh()
    state.minutes = hours(23)
    state.npcs.vera!.action = { type: 'sleep', place: 'house' }
    state.npcs.boris!.energy = 15
    routineSystem(state, ctx)
    expect(state.npcs.anna!.action).toEqual({ type: 'sleep', place: 'house' })
    expect(state.npcs.boris!.action).not.toMatchObject({ type: 'sleep' })
    expect(state.npcs.boris!.sleepRetryAt).toBeGreaterThan(state.tick)
    expect(sleepersIn(state, 'house')).toEqual(['anna', 'vera'])
  })

  it('занятость не превышает число кроватей, когда все трое хотят спать', () => {
    const state = fresh()
    state.minutes = hours(23)
    for (const npc of Object.values(state.npcs)) npc.energy = 15
    routineSystem(state, ctx)
    expect(sleepersIn(state, 'house')).toHaveLength(2)
  })
})

describe('сон в ходе мира', () => {
  it('ложится в начале окна и встаёт, когда окно кончилось', () => {
    let state = fresh()
    state.tick = 0
    state.minutes = hours(22) - ctx.minutesPerTick
    state.npcs.anna!.energy = 80
    let sleptAt = -1
    let wokeAt = -1
    for (let i = 0; i < 400 && wokeAt < 0; i++) {
      state = step(state, ctx)
      const sleeping = state.npcs.anna!.action?.type === 'sleep'
      if (sleeping && sleptAt < 0) sleptAt = state.minutes
      if (!sleeping && sleptAt >= 0) wokeAt = state.minutes
    }
    expect(sleptAt).toBeLessThanOrEqual(hours(22) + 2 * ctx.minutesPerTick)
    expect(wokeAt).toBeGreaterThanOrEqual(hours(24 + 6))
    expect(wokeAt).toBeLessThanOrEqual(hours(24 + 6) + 2 * ctx.minutesPerTick)
  })

  /** Анна измотана и дремлет у двери ночью, остальные заняты своим. */
  function dozingAtDoor(houseFull: boolean) {
    const state = fresh()
    state.minutes = hours(23)
    state.npcs.anna!.action = { type: 'sleep', place: null }
    state.npcs.anna!.energy = 8
    // Остальные спят в доме (дом полон) или стоят в стороне и не хотят спать (дом свободен).
    for (const id of ['boris', 'vera'] as const) {
      const npc = state.npcs[id]!
      if (houseFull) {
        npc.action = { type: 'sleep', place: 'house' }
        npc.energy = 0
      } else {
        npc.pos = { ...frog }
        npc.action = { type: 'idle', ticksLeft: 100000 }
        npc.energy = 100
      }
    }
    return state
  }

  it('дремлет у двери до outsideWakeAt, затем заходит в освободившийся дом, если всё ещё хочет спать', () => {
    let state = dozingAtDoor(false)
    let wokeAtEnergy = -1
    for (let i = 0; i < 400 && state.npcs.anna!.action?.type === 'sleep' && state.npcs.anna!.action.place === null; i++) {
      state = step(state, ctx)
    }
    wokeAtEnergy = state.npcs.anna!.energy
    // Проснулась от дрёмы ровно на пороге (+ не больше одного такта прироста) и сразу легла в дом: окно ещё идёт.
    expect(wokeAtEnergy).toBeGreaterThanOrEqual(balance.sleep.outsideWakeAt)
    expect(wokeAtEnergy).toBeLessThan(balance.sleep.outsideWakeAt + 1)
    expect(state.npcs.anna!.action).toEqual({ type: 'sleep', place: 'house' })
  })

  it('дом всё ещё полон: после дрёмы не спит, ставит повтор и выбирает занятие', () => {
    let state = dozingAtDoor(true)
    for (let i = 0; i < 400 && state.npcs.anna!.action?.type === 'sleep'; i++) state = step(state, ctx)
    expect(state.npcs.anna!.action).not.toMatchObject({ type: 'sleep' })
    expect(state.npcs.anna!.sleepRetryAt).toBeGreaterThan(state.tick)
    expect(sleepersIn(state, 'house')).toEqual(['boris', 'vera'])
  })

  it('перезапуск во время сна: продолжает спать, занятость та же', () => {
    let state = fresh()
    state.minutes = hours(23)
    state.npcs.anna!.energy = 50
    state.npcs.vera!.energy = 15
    for (let i = 0; i < 5; i++) state = step(state, ctx)
    const before = sleepersIn(state, 'house')
    expect(before.length).toBeGreaterThan(0)

    const restarted = hydrate(ctx, JSON.parse(JSON.stringify(state)))
    expect(sleepersIn(restarted, 'house')).toEqual(before)
    expect(restarted.npcs.anna!.action).toEqual(state.npcs.anna!.action)
  })
})
