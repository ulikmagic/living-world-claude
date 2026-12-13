import { describe, expect, it } from 'vitest'
import { balance } from '../balance'
import { village } from '../content/village'
import { createContext } from '../core/engine'
import { hydrate } from '../core/hydrate'
import { placePosition } from '../core/places'
import { routineSystem } from './routine'

const ctx = createContext(village, 2)
const meadow = placePosition(village, 'meadow')!

/** Борис на поляне — первом месте своего маршрута (ждёт там 15 тактов), днём и без желания спать. */
function borisAtMeadow(energy: number) {
  const state = hydrate(ctx, null)
  state.minutes = 12 * 60
  state.npcs.boris!.pos = { ...meadow }
  state.npcs.boris!.energy = energy
  return state
}

describe('ожидание в точке маршрута', () => {
  it('отдохнувший ждёт сколько задано', () => {
    const state = borisAtMeadow(60)
    routineSystem(state, ctx)
    expect(state.npcs.boris!.action).toEqual({ type: 'idle', ticksLeft: 15 })
  })

  it('уставший (ниже уровня «нормальный») задерживается в tiredWaitFactor раз дольше', () => {
    const state = borisAtMeadow(balance.sleep.levels.normal - 1)
    routineSystem(state, ctx)
    expect(state.npcs.boris!.action).toEqual({ type: 'idle', ticksLeft: Math.round(15 * balance.sleep.tiredWaitFactor) })
  })
})
