import { balance } from '../balance'
import type { SleepProfile } from '../content/types/npc'
import type { WorldState } from '../state/world'
import { clockOf } from './time'

export type EnergyLevel = 'fresh' | 'normal' | 'tired' | 'exhausted'

/** Сейчас окно сна жителя? Окно [from, to) может переходить через полночь. */
export function inSleepWindow(profile: SleepProfile, minutes: number): boolean {
  if (!profile.window) return false
  const { hour, minute } = clockOf(minutes)
  const now = hour + minute / 60
  const [from, to] = profile.window
  return from <= to ? now >= from && now < to : now >= from || now < to
}

/** Уровень энергии — только для подписи в HUD. */
export function energyLevel(energy: number): EnergyLevel {
  const { fresh, normal, tired } = balance.sleep.levels
  if (energy >= fresh) return 'fresh'
  if (energy >= normal) return 'normal'
  if (energy >= tired) return 'tired'
  return 'exhausted'
}

/** Кто спит внутри здания (в порядке жителей). Занятость нигде не хранится: она всегда вычисляется отсюда. */
export function sleepersIn(state: WorldState, buildingId: string): string[] {
  return Object.entries(state.npcs)
    .filter(([, npc]) => npc.action?.type === 'sleep' && npc.action.place === buildingId)
    .map(([id]) => id)
}
