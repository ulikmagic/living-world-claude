import { describe, expect, it } from 'vitest'
import { chance } from './chance'

describe('chance', () => {
  const state = { seed: 7, tick: 100 }

  it('в [0, 1) и детерминирована', () => {
    for (let tick = 0; tick < 500; tick++) {
      const x = chance({ seed: 7, tick }, 'anna', 'choice')
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
      expect(chance({ seed: 7, tick }, 'anna', 'choice')).toBe(x)
    }
  })

  it('зависит от зерна, такта, жителя и метки', () => {
    const base = chance(state, 'anna', 'choice')
    expect(chance({ ...state, seed: 8 }, 'anna', 'choice')).not.toBe(base)
    expect(chance({ ...state, tick: 101 }, 'anna', 'choice')).not.toBe(base)
    expect(chance(state, 'boris', 'choice')).not.toBe(base)
    expect(chance(state, 'anna', 'duration')).not.toBe(base)
  })

  it('распределена примерно равномерно', () => {
    const buckets = new Array(10).fill(0)
    for (let tick = 0; tick < 10000; tick++) buckets[Math.floor(chance({ seed: 1, tick }, 'vera', 'choice') * 10)]++
    for (const n of buckets) {
      expect(n).toBeGreaterThan(850)
      expect(n).toBeLessThan(1150)
    }
  })
})
