import { describe, expect, it } from 'vitest'
import { village } from '../content/village'
import { createContext } from './engine'
import { hydrate } from './hydrate'
import { energyLevel, inSleepWindow, sleepersIn } from './sleep'

const hours = (h: number) => h * 60
const ctx = createContext(village, 2)

describe('inSleepWindow', () => {
  it('окно через полночь: ночь внутри, день снаружи, конец не входит', () => {
    const profile = { window: [22, 6] as [number, number], urgeAt: 40, wakeAt: 90 }
    expect(inSleepWindow(profile, hours(22))).toBe(true)
    expect(inSleepWindow(profile, hours(23.5))).toBe(true)
    expect(inSleepWindow(profile, hours(2))).toBe(true)
    expect(inSleepWindow(profile, hours(6))).toBe(false)
    expect(inSleepWindow(profile, hours(12))).toBe(false)
    expect(inSleepWindow(profile, hours(21.9))).toBe(false)
  })

  it('окно внутри суток', () => {
    const profile = { window: [3, 11] as [number, number], urgeAt: 35, wakeAt: 90 }
    expect(inSleepWindow(profile, hours(3))).toBe(true)
    expect(inSleepWindow(profile, hours(10.9))).toBe(true)
    expect(inSleepWindow(profile, hours(11))).toBe(false)
    expect(inSleepWindow(profile, hours(2.9))).toBe(false)
  })

  it('работает и в следующие сутки', () => {
    const profile = { window: [22, 6] as [number, number], urgeAt: 40, wakeAt: 90 }
    expect(inSleepWindow(profile, hours(24 * 5 + 23))).toBe(true)
    expect(inSleepWindow(profile, hours(24 * 5 + 12))).toBe(false)
  })

  it('без окна — никогда', () => {
    const profile = { window: null, urgeAt: 20, wakeAt: 70 }
    for (let h = 0; h < 24; h++) expect(inSleepWindow(profile, hours(h))).toBe(false)
  })
})

describe('energyLevel', () => {
  it('границы уровней', () => {
    expect(energyLevel(100)).toBe('fresh')
    expect(energyLevel(75)).toBe('fresh')
    expect(energyLevel(74.9)).toBe('normal')
    expect(energyLevel(40)).toBe('normal')
    expect(energyLevel(39.9)).toBe('tired')
    expect(energyLevel(20)).toBe('tired')
    expect(energyLevel(19.9)).toBe('exhausted')
    expect(energyLevel(0)).toBe('exhausted')
  })
})

describe('sleepersIn', () => {
  it('считает только спящих внутри этого здания', () => {
    const state = hydrate(ctx, null)
    expect(sleepersIn(state, 'house')).toEqual([])
    state.npcs.anna!.action = { type: 'sleep', place: 'house' }
    state.npcs.boris!.action = { type: 'sleep', place: null }
    state.npcs.vera!.action = { type: 'idle', ticksLeft: 3 }
    expect(sleepersIn(state, 'house')).toEqual(['anna'])
    expect(sleepersIn(state, 'tavern')).toEqual([])
  })
})
