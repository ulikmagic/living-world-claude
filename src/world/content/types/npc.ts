import type { NpcLookId } from '../npcLooks'

/** Шаг маршрута: дойти до места (id здания или ориентира) и подождать `wait` тактов. */
export type RouteStep = { place: string; wait: number }

export type NpcDef = { id: string; name: string; look: NpcLookId; homeId: string; route: RouteStep[] }
