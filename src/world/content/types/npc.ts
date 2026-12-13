import type { NpcLookId } from '../npcLooks'

/** Шаг маршрута: дойти до места (id здания или ориентира) и подождать `wait` тактов. */
export type RouteStep = { place: string; wait: number }

/**
 * Характер сна. `window` — часы [from, to), могут переходить через полночь; null — режима дня нет.
 * Ложится при энергии ниже `urgeAt` (или в окне), встаёт при энергии `wakeAt` и выше, но не раньше конца окна.
 */
export type SleepProfile = { window: [number, number] | null; urgeAt: number; wakeAt: number }

/** `homeId` — здание с кроватями, где NPC спит. */
export type NpcDef = { id: string; name: string; look: NpcLookId; homeId: string; route: RouteStep[]; sleep: SleepProfile }
