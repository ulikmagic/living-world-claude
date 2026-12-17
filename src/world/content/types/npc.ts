import type { NpcLookId } from '../npcLooks'

/** Чем свободный житель может заняться: работает, отдыхает или гуляет. */
export type ActivityKind = 'work' | 'rest' | 'walk'

/** Склонность к занятиям (≥ 0, не все нули): чем больше, тем чаще выбор падает на это занятие. */
export type ActivityLikes = Record<ActivityKind, number>

/** Работа: место (id здания или ориентира) и часы [from, to) в 0–24, когда она доступна. */
export type WorkProfile = { place: string; hours: [number, number] }

/**
 * Характер сна. `window` — часы [from, to), могут переходить через полночь; null — режима дня нет.
 * Ложится при энергии ниже `urgeAt` (или в окне), встаёт при энергии `wakeAt` и выше, но не раньше конца окна.
 */
export type SleepProfile = { window: [number, number] | null; urgeAt: number; wakeAt: number }

/**
 * Реакция на пожар. `fight` — идёт к двери горящего здания и тушит; `hide` и `watch` — идут в `place`
 * (убегает и прячется / приходит смотреть).
 */
export type FireReaction = { mode: 'fight' } | { mode: 'hide' | 'watch'; place: string }

/** `homeId` — здание с кроватями, где NPC спит. */
export type NpcDef = {
  id: string
  name: string
  look: NpcLookId
  homeId: string
  likes: ActivityLikes
  work: WorkProfile
  /** Где отдыхает (id здания или ориентира). */
  restPlace: string
  sleep: SleepProfile
  onFire: FireReaction
}
