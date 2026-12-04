import { describe, expect, it } from 'vitest'
import { village } from '../content/village'
import { createContext, step } from './engine'
import { hydrate } from './hydrate'
import type { WorldContent } from '../content/types/world'
import type { WorldState } from '../state/world'
import { SCHEMA_VERSION } from '../state/world'
import { placePosition } from './places'
import { START_MINUTES } from './time'

const ctx = createContext(village, 2)

function advanced(ticks: number): WorldState {
  let state = hydrate(ctx, null)
  for (let i = 0; i < ticks; i++) state = step(state, ctx)
  return state
}

describe('hydrate', () => {
  it('без сохранения — новый мир, NPC у дверей своих домов', () => {
    const state = hydrate(ctx, null)
    expect(state).toMatchObject({ schemaVersion: SCHEMA_VERSION, tick: 0, minutes: START_MINUTES })
    for (const def of village.npcs) {
      expect(state.npcs[def.id]!.pos).toEqual(placePosition(village, def.homeId))
    }
  })

  it('сохраняет время и позиции, а действия перепланирует', () => {
    const saved = advanced(37)
    const state = hydrate(ctx, saved)
    expect(state.tick).toBe(37)
    expect(state.minutes).toBe(saved.minutes)
    expect(state.npcs.anna!.pos).toEqual(saved.npcs.anna!.pos)
    expect(Object.values(state.npcs).every((npc) => npc.action === null)).toBe(true)
  })

  it('новый NPC из контента появляется, удалённый — исчезает', () => {
    const saved = advanced(5)
    const content: WorldContent = {
      ...village,
      npcs: [...village.npcs.filter((n) => n.id !== 'boris'), { id: 'gleb', name: 'Глеб', look: 'samuraiBlue', homeId: 'bakery', route: [{ place: 'frog', wait: 5 }] }],
    }
    const state = hydrate(createContext(content, 2), saved)
    expect(state.npcs.boris).toBeUndefined()
    expect(state.npcs.gleb!.pos).toEqual(placePosition(content, 'bakery'))
  })

  it('NPC на тайле, который заняло новое здание, возвращается домой', () => {
    const saved = advanced(5)
    saved.npcs.vera!.pos = { x: 1, y: 14 }
    const content: WorldContent = {
      ...village,
      buildings: [...village.buildings, { id: 'forge', type: 'house', name: 'Кузница', pos: { x: 0, y: 13 } }],
    }
    const state = hydrate(createContext(content, 2), saved)
    expect(state.npcs.vera!.pos).toEqual(placePosition(content, 'house'))
  })

  it('другая версия схемы — мир с нуля', () => {
    const saved = { ...advanced(20), schemaVersion: SCHEMA_VERSION + 1 }
    expect(hydrate(ctx, saved).tick).toBe(0)
  })
})
