import { balance } from '../balance'
import type { NpcAction } from '../actions'
import type { ActivityKind } from '../content/types/npc'
import type { WorldContent } from '../content/types/world'
import type { WorldState } from '../state/world'
import type { FireMode } from '../actions/reactToFire'
import type { ActivityReason } from '../actions/activity'
import { isBurning } from './fire'
import type { Vec2 } from './geometry'
import { placePosition } from './places'
import { energyLevel } from './sleep'
import type { EnergyLevel } from './sleep'
import { clockOf } from './time'

/** Действие без координат и путей: только то, что видно со стороны. `reason` бывает только у собственных действий. */
export type PerceivedAction =
  | { type: 'idle' }
  | { type: 'activity'; kind: ActivityKind; going: boolean; place: string | null; reason?: ActivityReason }
  | { type: 'walkTo'; place: string; purpose: 'sleep' | FireMode | null }
  | { type: 'reactToFire'; mode: FireMode }
  | { type: 'sleep'; place: string | null }

export type PerceivedNpc = { id: string; action: PerceivedAction; /** Видимый житель стоит у этого места, иначе null. */ at: string | null }

export type Perception = {
  hour: number
  minute: number
  self: {
    action: PerceivedAction
    /** Ближайшее место (здание или ориентир) и стоит ли NPC прямо у него. */
    near: { id: string; here: boolean } | null
    energy: EnergyLevel
  }
  /** Жители в радиусе видимости, кроме спящих в доме. */
  others: PerceivedNpc[]
  /** Пожар в радиусе замечания: горит или уже только дымит. */
  fire: { buildingId: string; burning: boolean } | null
}

const dist = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)

function perceiveAction(action: NpcAction | null, own: boolean): PerceivedAction {
  if (!action) return { type: 'idle' }
  switch (action.type) {
    case 'idle':
      return { type: 'idle' }
    case 'activity':
      return { type: 'activity', kind: action.kind, going: action.path.length > 0, place: action.place, ...(own ? { reason: action.reason } : {}) }
    case 'walkTo':
      return { type: 'walkTo', place: action.place, purpose: action.purpose ?? null }
    case 'reactToFire':
      return { type: 'reactToFire', mode: action.mode }
    case 'sleep':
      return { type: 'sleep', place: action.place }
  }
}

function nearestPlace(content: WorldContent, pos: Vec2): { id: string; here: boolean } | null {
  let best: { id: string; d: number } | null = null
  for (const id of [...content.buildings.map((b) => b.id), ...content.landmarks.map((l) => l.id)]) {
    const p = placePosition(content, id)
    if (!p) continue
    const d = dist(p, pos)
    if (!best || d < best.d) best = { id, d }
  }
  return best && { id: best.id, here: best.d === 0 }
}

/**
 * Что NPC знает о мире прямо сейчас. Чистая функция: ни координат, ни чисел энергии, ни зерна, ни такта,
 * ни жителей вне видимости. Передавать модели можно только её результат, а не `WorldState`.
 */
export function perceive(state: WorldState, content: WorldContent, npcId: string): Perception | null {
  const me = state.npcs[npcId]
  if (!me) return null
  const { hour, minute } = clockOf(state.minutes)
  const others: PerceivedNpc[] = []
  for (const [id, npc] of Object.entries(state.npcs)) {
    if (id === npcId) continue
    if (npc.action?.type === 'sleep' && npc.action.place !== null) continue
    if (dist(npc.pos, me.pos) > balance.perception.seeRadius) continue
    const near = nearestPlace(content, npc.pos)
    others.push({ id, action: perceiveAction(npc.action, false), at: near?.here ? near.id : null })
  }
  const door = state.fire ? placePosition(content, state.fire.buildingId) : null
  const fire =
    state.fire && door && dist(door, me.pos) <= balance.fire.noticeRadius
      ? { buildingId: state.fire.buildingId, burning: isBurning(state.fire) }
      : null
  return {
    hour,
    minute,
    self: { action: perceiveAction(me.action, true), near: nearestPlace(content, me.pos), energy: energyLevel(me.energy) },
    others,
    fire,
  }
}
