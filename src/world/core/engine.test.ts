import { describe, expect, it } from 'vitest'
import { village } from '../content/village'
import { createContext, step } from './engine'
import { hydrate } from './hydrate'
import type { WorldState } from '../state/world'
import { isWalkable } from './map/pathfinding'
import { placePosition } from './places'
import { START_MINUTES } from './time'

const ctx = createContext(village, 2)

function run(ticks: number, from: WorldState = hydrate(ctx, null)): WorldState {
  let state = from
  for (let i = 0; i < ticks; i++) state = step(state, ctx)
  return state
}

describe('step', () => {
  it('двигает время', () => {
    const state = run(10)
    expect(state.tick).toBe(10)
    expect(state.minutes).toBe(START_MINUTES + 20)
  })

  it('не меняет исходное состояние', () => {
    const before = hydrate(ctx, null)
    const copy = JSON.parse(JSON.stringify(before))
    step(before, ctx)
    expect(before).toEqual(copy)
  })

  it('Анна доходит до пекарни — первого места своего маршрута', () => {
    const bakery = placePosition(village, 'bakery')!
    let state = hydrate(ctx, null)
    let arrivedAt = -1
    for (let i = 1; i <= 200 && arrivedAt < 0; i++) {
      state = step(state, ctx)
      const anna = state.npcs.anna!
      if (anna.pos.x === bakery.x && anna.pos.y === bakery.y) arrivedAt = i
    }
    expect(arrivedAt).toBeGreaterThan(0)
  })

  it('NPC никогда не стоят на непроходимых тайлах', () => {
    let state = hydrate(ctx, null)
    for (let i = 0; i < 500; i++) {
      state = step(state, ctx)
      for (const npc of Object.values(state.npcs)) expect(isWalkable(ctx.grid, npc.pos)).toBe(true)
    }
  })

  it('детерминирован', () => {
    expect(run(300)).toEqual(run(300))
  })

  it('состояние переживает JSON без потерь', () => {
    const state = run(50)
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
  })
})
