import { describe, expect, it } from 'vitest'
import { balance } from '../balance'
import { village } from '../content/village'
import { createContext } from '../core/engine'
import { updateAction } from './index'
import type { ActivityAction } from './activity'
import type { NpcBody } from '../state/npc'

const ctx = createContext(village, 2)
const make = (path: { x: number; y: number }[], ticksLeft: number): ActivityAction => ({
  type: 'activity',
  kind: 'work',
  place: 'bakery',
  target: { x: 3, y: 1 },
  path,
  ticksLeft,
  reason: 'character',
})

describe('действие activity', () => {
  it('идёт по тайлу за такт, потом считает ticksLeft', () => {
    const npc: NpcBody = { pos: { x: 0, y: 1 }, facing: 'down' }
    const action = make([{ x: 1, y: 1 }, { x: 2, y: 1 }], 2)
    expect(updateAction(action, npc, ctx)).toBe('running')
    expect(npc).toEqual({ pos: { x: 1, y: 1 }, facing: 'right' })
    expect(updateAction(action, npc, ctx)).toBe('running')
    expect(action.ticksLeft).toBe(2) // пришёл: время на месте ещё не пошло
    expect(updateAction(action, npc, ctx)).toBe('running')
    expect(action.ticksLeft).toBe(1)
    expect(updateAction(action, npc, ctx)).toBe('done')
    expect(npc.pos).toEqual({ x: 2, y: 1 })
  })

  it('на месте без пути только ждёт', () => {
    const npc: NpcBody = { pos: { x: 3, y: 1 }, facing: 'up' }
    const action = make([], 1)
    expect(updateAction(action, npc, ctx)).toBe('done')
    expect(npc).toEqual({ pos: { x: 3, y: 1 }, facing: 'up' })
  })

  it('отдых на месте — restDrainPerHour меньше обычного расхода', () => {
    expect(balance.activity.restDrainPerHour).toBeLessThan(balance.sleep.drainPerHour)
  })
})
