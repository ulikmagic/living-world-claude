import { balance } from '../balance'
import type { WorldContent } from '../content/types/world'
import type { FireState } from '../state/fire'
import type { WorldState } from '../state/world'

export type IgniteResult =
  | { ok: true; state: WorldState }
  | { ok: false; reason: 'unknown-building' | 'not-flammable' | 'already-burning' }

/** Горит ли сейчас (дым — уже не горит). */
export function isBurning(fire: FireState | null): boolean {
  return fire !== null && fire.left > 0
}

/** Поджигает здание: новое состояние либо причина отказа. Исходное состояние не меняется. */
export function igniteFire(state: WorldState, content: WorldContent, buildingId: string): IgniteResult {
  const building = content.buildings.find((b) => b.id === buildingId)
  if (!building) return { ok: false, reason: 'unknown-building' }
  if (!building.flammable) return { ok: false, reason: 'not-flammable' }
  if (state.fire) return { ok: false, reason: 'already-burning' }
  const fire: FireState = {
    buildingId,
    left: balance.fire.burnTicks,
    smokeLeft: balance.fire.smokeTicks,
    noticedBy: [],
    helpedBy: [],
  }
  return { ok: true, state: { ...state, fire } }
}
