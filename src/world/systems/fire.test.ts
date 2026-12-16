import { describe, expect, it } from 'vitest'
import { planFire } from '../actions/reactToFire'
import { balance } from '../balance'
import type { WorldContent } from '../content/types/world'
import { village } from '../content/village'
import { createContext, step } from '../core/engine'
import { igniteFire } from '../core/fire'
import { hydrate } from '../core/hydrate'
import { isWalkable } from '../core/map/pathfinding'
import { placePosition } from '../core/places'
import type { NpcState } from '../state/npc'
import type { WorldState } from '../state/world'
import { fireSystem } from './fire'

const ctx = createContext(village, 2)
const door = placePosition(village, 'bakery')!
const tavern = placePosition(village, 'tavern')!
const frog = placePosition(village, 'frog')!
const MIN_ENERGY = balance.sleep.critical
const manhattan = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)

/** Проходимый тайл на заданном расстоянии от двери пекарни. */
function tileAt(distance: number) {
  for (let y = 0; y < ctx.grid.h; y++) {
    for (let x = 0; x < ctx.grid.w; x++) if (isWalkable(ctx.grid, { x, y }) && manhattan({ x, y }, door) === distance) return { x, y }
  }
  throw new Error(`нет тайла на расстоянии ${distance}`)
}

/** Днём, все заняты ожиданием, огонь горит. */
function burning(): WorldState {
  const state = hydrate(ctx, null)
  state.minutes = 12 * 60
  for (const npc of Object.values(state.npcs)) {
    npc.energy = 60
    npc.action = { type: 'idle', ticksLeft: 500 }
  }
  const lit = igniteFire(state, village, 'bakery')
  if (!lit.ok) throw new Error('не загорелось')
  return lit.state
}

function run(state: WorldState, ticks: number, until?: (s: WorldState) => boolean): WorldState {
  for (let i = 0; i < ticks && !until?.(state); i++) state = step(state, ctx)
  return state
}

describe('кто замечает огонь', () => {
  it('на границе радиуса — замечает, на тайл дальше — нет; действие прерывается в тот же такт', () => {
    const state = burning()
    state.npcs.anna!.pos = tileAt(balance.fire.noticeRadius)
    state.npcs.boris!.pos = tileAt(balance.fire.noticeRadius + 1)
    state.npcs.vera!.pos = tileAt(balance.fire.noticeRadius + 1)
    fireSystem(state, ctx)
    expect(state.fire!.noticedBy).toEqual(['anna'])
    expect(state.npcs.anna!.action).toBeNull()
    expect(state.npcs.boris!.action).toEqual({ type: 'idle', ticksLeft: 500 })
  })

  it('спящий и измотанный не замечают', () => {
    const state = burning()
    for (const npc of Object.values(state.npcs)) npc.pos = { ...door }
    state.npcs.anna!.action = { type: 'sleep', place: null }
    state.npcs.boris!.energy = MIN_ENERGY
    fireSystem(state, ctx)
    expect(state.fire!.noticedBy).toEqual(['vera'])
  })

  it('дым не замечают', () => {
    const state = burning()
    state.fire!.left = 0
    state.npcs.anna!.pos = { ...door }
    fireSystem(state, ctx)
    expect(state.fire!.noticedBy).toEqual([])
  })

  it('проснувшийся во время пожара узнаёт о нём на общих основаниях', () => {
    const state = burning()
    state.npcs.anna!.pos = { ...door }
    state.npcs.anna!.action = { type: 'sleep', place: null }
    state.npcs.boris!.pos = tileAt(balance.fire.noticeRadius + 1)
    state.npcs.vera!.pos = tileAt(balance.fire.noticeRadius + 1)
    fireSystem(state, ctx)
    expect(state.fire!.noticedBy).toEqual([])
    state.npcs.anna!.action = null
    fireSystem(state, ctx)
    expect(state.fire!.noticedBy).toEqual(['anna'])
  })
})

describe('реакции', () => {
  /** Все трое рядом с пекарней, прерваны, ждут решения. */
  function nearby(): WorldState {
    const state = burning()
    for (const id of ['anna', 'boris', 'vera']) state.npcs[id]!.pos = tileAt(5)
    return state
  }

  it('каждый mode ведёт в своё место, значок/подпись по mode, и держится до конца огня', () => {
    let state = run(nearby(), 60)
    expect(state.fire!.noticedBy.sort()).toEqual(['anna', 'boris', 'vera'])
    const expected = [
      ['anna', door, 'fight'],
      ['boris', tavern, 'hide'],
      ['vera', frog, 'watch'],
    ] as const
    for (const [id, pos, mode] of expected) {
      expect(state.npcs[id]!.pos, id).toEqual(pos)
      expect(state.npcs[id]!.action, id).toEqual({ type: 'reactToFire', mode })
    }
    // Держатся, пока горит.
    while (state.fire && state.fire.left > 0) {
      for (const [id, , mode] of expected) expect(state.npcs[id]!.action, `${id}, left ${state.fire.left}`).toEqual({ type: 'reactToFire', mode })
      state = step(state, ctx)
    }
    // Погас: все свободны сразу.
    for (const id of ['anna', 'boris', 'vera']) expect(state.npcs[id]!.action?.type).not.toBe('reactToFire')
  })

  it('на месте Анна и Вера повёрнуты к зданию', () => {
    const state = run(nearby(), 60)
    expect(state.npcs.anna!.facing).toBe('up')
    // Вера у камня (20,13) смотрит на пекарню (центр ≈ 19.5, 4.5): вверх.
    expect(state.npcs.vera!.facing).toBe('up')
  })

  it('в пути значок тот же: идут с purpose = mode', () => {
    const state = run(nearby(), 2)
    expect(state.npcs.anna!.action).toMatchObject({ type: 'walkTo', purpose: 'fight', place: 'bakery' })
    expect(state.npcs.boris!.action).toMatchObject({ type: 'walkTo', purpose: 'hide', place: 'tavern' })
    expect(state.npcs.vera!.action).toMatchObject({ type: 'walkTo', purpose: 'watch', place: 'frog' })
  })

  it('недостижимое место не вешает жителя: остаётся где стоит, fight превращается в watch', () => {
    const blocked = { ...ctx, grid: { ...ctx.grid, blocked: new Uint8Array(ctx.grid.blocked).fill(1) } }
    const state = nearby()
    state.fire!.noticedBy = ['anna', 'boris']
    for (const id of ['anna', 'boris']) state.npcs[id]!.action = null
    for (const id of ['anna', 'boris']) {
      const def = village.npcs.find((n) => n.id === id)!
      const pos = { ...state.npcs[id]!.pos }
      const action = planFire(state, def, state.npcs[id]!, blocked)
      expect(action, id).toEqual({ type: 'reactToFire', mode: id === 'anna' ? 'watch' : 'hide' })
      expect(state.npcs[id]!.pos).toEqual(pos)
    }
  })

  it('помощь ускоряет тушение, только когда Анна стоит у двери, а не идёт к ней', () => {
    const walking = nearby()
    walking.fire!.noticedBy = ['anna']
    walking.npcs.anna!.action = null
    const afterWalk = step(walking, ctx) // Анна ещё идёт
    expect(afterWalk.npcs.anna!.action?.type).toBe('walkTo')
    expect(afterWalk.fire!.left).toBe(balance.fire.burnTicks - 1)
    expect(afterWalk.fire!.helpedBy).toEqual([])

    const standing = nearby()
    standing.fire!.noticedBy = ['anna']
    standing.npcs.anna!.pos = { ...door }
    standing.npcs.anna!.action = { type: 'reactToFire', mode: 'fight' }
    const afterStand = step(standing, ctx)
    expect(afterStand.fire!.left).toBe(balance.fire.burnTicks - 1 - balance.fire.helpBonus)
    expect(afterStand.fire!.helpedBy).toEqual(['anna'])
  })

  it('огонь гаснет, дымит smokeTicks тактов и исчезает; кончился огонь у идущих — они свободны', () => {
    const state = burning()
    state.fire!.noticedBy = ['boris']
    state.fire!.left = 1
    state.npcs.boris!.action = { type: 'walkTo', place: 'tavern', path: [{ x: 1, y: 1 }], purpose: 'hide' }
    let next = step(state, ctx)
    expect(next.fire).toMatchObject({ left: 0, smokeLeft: balance.fire.smokeTicks })
    expect(next.npcs.boris!.action).not.toMatchObject({ purpose: 'hide' })
    for (let i = 0; i < balance.fire.smokeTicks - 1; i++) next = step(next, ctx)
    expect(next.fire).not.toBeNull()
    expect(next.fire!.smokeLeft).toBe(1)
    next = step(next, ctx)
    expect(next.fire).toBeNull()
  })
})

describe('порядок решений: измотан → пожар → сон → занятие', () => {
  it('идущий спать, но не измотанный реагирует на пожар', () => {
    const state = burning()
    state.npcs.anna!.pos = tileAt(5)
    state.npcs.anna!.action = { type: 'walkTo', place: 'house', path: [{ x: 1, y: 1 }], purpose: 'sleep' }
    state.npcs.anna!.energy = 30
    const next = step(state, ctx)
    expect(next.fire!.noticedBy).toContain('anna')
    expect(next.npcs.anna!.action).toMatchObject({ type: 'walkTo', purpose: 'fight' })
  })

  it('измотанный бросает реакцию, уходит спать и не возвращается, пока измотан', () => {
    let state = burning()
    state.npcs.boris!.pos = { ...tavern }
    state.fire!.noticedBy = ['boris']
    state.npcs.boris!.action = { type: 'reactToFire', mode: 'hide' }
    state.npcs.boris!.energy = MIN_ENERGY + 0.01
    state = step(state, ctx) // needs: энергия падает до порога → fire освобождает → routine укладывает
    const action = state.npcs.boris!.action as NpcState['action']
    expect(action?.type === 'sleep' || (action?.type === 'walkTo' && action.purpose === 'sleep')).toBe(true)
    for (let i = 0; i < 5; i++) {
      state = step(state, ctx)
      expect(state.npcs.boris!.action?.type).not.toBe('reactToFire')
    }
  })

  it('планирует пожар только заметившим и только пока горит', () => {
    const state = burning()
    const def = village.npcs.find((n) => n.id === 'anna')!
    state.npcs.anna!.action = null
    expect(planFire(state, def, state.npcs.anna!, ctx)).toBeNull()
    state.fire!.noticedBy = ['anna']
    expect(planFire(state, def, state.npcs.anna!, ctx)).not.toBeNull()
    state.npcs.anna!.energy = MIN_ENERGY
    expect(planFire(state, def, state.npcs.anna!, ctx)).toBeNull()
    state.npcs.anna!.energy = 60
    state.fire!.left = 0
    expect(planFire(state, def, state.npcs.anna!, ctx)).toBeNull()
  })
})

describe('контент', () => {
  it('чужой content без onFire-места ловит validate', async () => {
    const { validateContent } = await import('../core/validate')
    const broken: WorldContent = { ...village, npcs: village.npcs.map((n) => (n.id === 'boris' ? { ...n, onFire: { mode: 'hide', place: 'nowhere' } } : n)) }
    expect(validateContent(broken).some((e) => e.includes('onFire') && e.includes('nowhere'))).toBe(true)
  })
})
