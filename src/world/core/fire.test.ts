import { describe, expect, it } from 'vitest'
import { balance } from '../balance'
import { village } from '../content/village'
import { createContext } from './engine'
import { igniteFire, isBurning } from './fire'
import { hydrate } from './hydrate'

const ctx = createContext(village, 2)

describe('igniteFire', () => {
  it('поджигает пекарню: полный запас, дым в запасе, никто ещё не заметил', () => {
    const state = hydrate(ctx, null)
    const result = igniteFire(state, village, 'bakery')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.fire).toEqual({
      buildingId: 'bakery',
      left: balance.fire.burnTicks,
      smokeLeft: balance.fire.smokeTicks,
      noticedBy: [],
      helpedBy: [],
    })
    expect(isBurning(result.state.fire)).toBe(true)
  })

  it('исходное состояние не меняет', () => {
    const state = hydrate(ctx, null)
    const before = JSON.stringify(state)
    igniteFire(state, village, 'bakery')
    expect(JSON.stringify(state)).toBe(before)
    expect(state.fire).toBeNull()
  })

  it('отказывает: чужой id, негорючее здание', () => {
    const state = hydrate(ctx, null)
    expect(igniteFire(state, village, 'nowhere')).toEqual({ ok: false, reason: 'unknown-building' })
    expect(igniteFire(state, village, 'tavern')).toEqual({ ok: false, reason: 'not-flammable' })
  })

  it('отказывает во время огня и во время дыма', () => {
    const burning = igniteFire(hydrate(ctx, null), village, 'bakery')
    if (!burning.ok) throw new Error('не загорелось')
    expect(igniteFire(burning.state, village, 'bakery')).toEqual({ ok: false, reason: 'already-burning' })
    const smoke = { ...burning.state, fire: { ...burning.state.fire!, left: 0 } }
    expect(isBurning(smoke.fire)).toBe(false)
    expect(igniteFire(smoke, village, 'bakery')).toEqual({ ok: false, reason: 'already-burning' })
  })
})
