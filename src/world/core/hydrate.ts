import type { NpcDef } from '../content/types/npc'
import type { NpcState } from '../state/npc'
import type { TickContext } from './tick'
import type { WorldState } from '../state/world'
import { SCHEMA_VERSION } from '../state/world'
import { isWalkable } from './map/pathfinding'
import { placePosition } from './places'
import { START_MINUTES } from './time'

/**
 * Склеивает контент и сохранённое состояние.
 * Новые NPC из контента получают начальное состояние, удалённые отбрасываются.
 * Текущие действия перепланируются: контент мог измениться, и старый путь может упираться в новое здание.
 */
export function hydrate(ctx: TickContext, saved: WorldState | null): WorldState {
  const base = saved?.schemaVersion === SCHEMA_VERSION ? saved : null
  const npcs: Record<string, NpcState> = {}
  for (const def of ctx.content.npcs) {
    const prev = base?.npcs[def.id]
    npcs[def.id] =
      prev && isWalkable(ctx.grid, prev.pos)
        ? { ...prev, action: null, routeIndex: prev.routeIndex % Math.max(1, def.route.length) }
        : initialNpc(def, ctx)
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    tick: base?.tick ?? 0,
    minutes: base?.minutes ?? START_MINUTES,
    npcs,
  }
}

function initialNpc(def: NpcDef, ctx: TickContext): NpcState {
  const home = placePosition(ctx.content, def.homeId) ?? { x: 0, y: 0 }
  return { pos: { ...home }, facing: 'down', routeIndex: 0, action: null }
}
