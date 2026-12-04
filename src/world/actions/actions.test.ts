import { describe, expect, it } from 'vitest'
import { village } from '../content/village'
import { createContext } from '../core/engine'
import type { NpcBody } from '../state/npc'
import { actions, updateAction } from './index'
import { planWalk } from './walkTo'

const ctx = createContext(village, 2)

describe('реестр действий', () => {
  it('ключ реестра совпадает с типом действия', () => {
    for (const [key, def] of Object.entries(actions)) expect(def.type).toBe(key)
  })
})

describe('idle', () => {
  it('ждёт заданное число тактов', () => {
    const npc: NpcBody = { pos: { x: 5, y: 7 }, facing: 'down' }
    const action = { type: 'idle' as const, ticksLeft: 2 }
    expect(updateAction(action, npc, ctx)).toBe('running')
    expect(updateAction(action, npc, ctx)).toBe('done')
    expect(npc.pos).toEqual({ x: 5, y: 7 })
  })
})

describe('walkTo', () => {
  it('идёт по тайлу за такт, поворачивается по ходу и заканчивает у цели', () => {
    const npc: NpcBody = { pos: { x: 5, y: 7 }, facing: 'down' }
    const action = planWalk(ctx.grid, npc.pos, 'test', { x: 8, y: 7 })!
    expect(updateAction(action, npc, ctx)).toBe('running')
    expect(npc).toEqual({ pos: { x: 6, y: 7 }, facing: 'right' })
    expect(updateAction(action, npc, ctx)).toBe('running')
    expect(updateAction(action, npc, ctx)).toBe('done')
    expect(npc.pos).toEqual({ x: 8, y: 7 })
  })

  it('не строится, если до цели не дойти', () => {
    expect(planWalk(ctx.grid, { x: 5, y: 7 }, 'house', { x: 5, y: 5 })).toBeNull()
  })
})
