import { describe, expect, it } from 'vitest'
import { balance } from '../balance'
import { village } from '../content/village'
import { createContext } from '../core/engine'
import { hydrate } from '../core/hydrate'
import { needsSystem } from './needs'

const ctx = createContext(village, 2)
const hours = (h: number) => h * 60
const fresh = () => hydrate(ctx, null)

describe('энергия', () => {
  it('бодрствующий теряет энергию, за игровой час ровно drainPerHour', () => {
    const state = fresh()
    for (let i = 0; i < 30; i++) needsSystem(state, ctx)
    expect(state.npcs.anna!.energy).toBeCloseTo(balance.sleep.startEnergy - balance.sleep.drainPerHour)
  })

  it('идущий и ждущий устают так же, как бодрствующие', () => {
    const state = fresh()
    state.npcs.anna!.action = { type: 'idle', ticksLeft: 5 }
    state.npcs.boris!.action = { type: 'walkTo', place: 'bakery', path: [] }
    for (let i = 0; i < 30; i++) needsSystem(state, ctx)
    expect(state.npcs.anna!.energy).toBeCloseTo(state.npcs.boris!.energy)
    expect(state.npcs.anna!.energy).toBeCloseTo(balance.sleep.startEnergy - balance.sleep.drainPerHour)
  })

  it('отдыхающий на месте тратит restDrainPerHour, идущий к месту отдыха — обычные drainPerHour', () => {
    const state = fresh()
    const rest = { type: 'activity', kind: 'rest', place: 'house', target: { x: 5, y: 7 }, ticksLeft: 10, reason: 'character' } as const
    state.npcs.anna!.action = { ...rest, path: [] }
    state.npcs.boris!.action = { ...rest, path: [{ x: 1, y: 1 }] }
    for (let i = 0; i < 30; i++) needsSystem(state, ctx)
    expect(state.npcs.anna!.energy).toBeCloseTo(balance.sleep.startEnergy - balance.activity.restDrainPerHour)
    expect(state.npcs.boris!.energy).toBeCloseTo(balance.sleep.startEnergy - balance.sleep.drainPerHour)
  })

  it('спящий в доме набирает gainPerHour, на улице — outsideGainPerHour', () => {
    const state = fresh()
    state.npcs.anna!.energy = 20
    state.npcs.boris!.energy = 20
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    state.npcs.boris!.action = { type: 'sleep', place: null }
    // Окно Анны (22–06) идёт: просыпаться она не должна, пока считаем.
    state.minutes = hours(23)
    for (let i = 0; i < 30; i++) needsSystem(state, ctx)
    expect(state.npcs.anna!.energy).toBeCloseTo(20 + balance.sleep.gainPerHour)
    expect(state.npcs.boris!.energy).toBeCloseTo(20 + balance.sleep.outsideGainPerHour)
  })

  it('всегда в пределах 0–100', () => {
    const state = fresh()
    state.minutes = hours(23) // окно Анны: она не проснётся, пока считаем
    state.npcs.boris!.energy = 0.05
    state.npcs.boris!.action = { type: 'idle', ticksLeft: 5 }
    state.npcs.anna!.energy = 99.9
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    for (let i = 0; i < 100; i++) needsSystem(state, ctx)
    expect(state.npcs.boris!.energy).toBe(0)
    expect(state.npcs.anna!.energy).toBe(100)
  })
})

describe('пробуждение', () => {
  it('днём отдохнувший просыпается', () => {
    const state = fresh()
    state.minutes = hours(12)
    state.npcs.anna!.energy = 95
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).toBeNull()
  })

  it('пока идёт окно, спит даже при 100%', () => {
    const state = fresh()
    state.minutes = hours(23)
    state.npcs.anna!.energy = 100
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).toEqual({ type: 'sleep', place: 'house' })
  })

  it('окно кончается ровно в 06:00', () => {
    const state = fresh()
    state.npcs.anna!.energy = 100
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    state.minutes = hours(6) - 1
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).not.toBeNull()
    state.minutes = hours(6)
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).toBeNull()
  })

  it('вне окна не выспавшийся досыпает до wakeAt', () => {
    const state = fresh()
    state.minutes = hours(12)
    state.npcs.anna!.energy = 60
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).not.toBeNull()
  })

  it('Борис без окна встаёт по wakeAt в любое время суток', () => {
    for (const h of [0, 6, 12, 18]) {
      const state = fresh()
      state.minutes = hours(h)
      state.npcs.boris!.action = { type: 'sleep', place: 'house' }
      state.npcs.boris!.energy = 60
      needsSystem(state, ctx)
      expect(state.npcs.boris!.action, `${h}:00, 60%`).not.toBeNull()
      state.npcs.boris!.energy = 75
      needsSystem(state, ctx)
      expect(state.npcs.boris!.action, `${h}:00, 75%`).toBeNull()
    }
  })

  it('спящий на улице только дремлет: просыпается при outsideWakeAt, окно сна не учитывается', () => {
    expect(balance.sleep.critical).toBeLessThan(balance.sleep.outsideWakeAt)
    const state = fresh()
    state.minutes = hours(23) // окно Анны идёт, в доме она спала бы до утра
    state.npcs.anna!.action = { type: 'sleep', place: null }
    state.npcs.anna!.energy = balance.sleep.outsideWakeAt - 1
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).toEqual({ type: 'sleep', place: null })
    state.npcs.anna!.energy = balance.sleep.outsideWakeAt
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).toBeNull()
  })

  it('в доме при той же энергии окно по-прежнему держит спящего', () => {
    const state = fresh()
    state.minutes = hours(23)
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    state.npcs.anna!.energy = balance.sleep.outsideWakeAt + 20
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).toEqual({ type: 'sleep', place: 'house' })
  })

  it('идущего и ждущего не будит', () => {
    const state = fresh()
    state.minutes = hours(12)
    state.npcs.anna!.action = { type: 'idle', ticksLeft: 5 }
    state.npcs.boris!.action = { type: 'walkTo', place: 'bakery', path: [{ x: 1, y: 1 }] }
    needsSystem(state, ctx)
    expect(state.npcs.anna!.action).toEqual({ type: 'idle', ticksLeft: 5 })
    expect(state.npcs.boris!.action).not.toBeNull()
  })
})
