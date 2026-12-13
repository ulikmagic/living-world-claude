import { balance } from '../balance'
import type { NpcDef } from '../content/types/npc'
import type { NpcState } from '../state/npc'
import type { TickContext } from './tick'
import type { WorldState } from '../state/world'
import { SCHEMA_VERSION } from '../state/world'
import { isWalkable } from './map/pathfinding'
import { placePosition } from './places'
import { START_MINUTES } from './time'

/** Житель из сохранения: поля, добавленные позже, в старых сохранениях отсутствуют. */
type SavedNpc = Omit<NpcState, 'energy' | 'sleepRetryAt'> & Partial<Pick<NpcState, 'energy' | 'sleepRetryAt'>>

/**
 * Склеивает контент и сохранённое состояние.
 * Новые NPC из контента получают начальное состояние, удалённые отбрасываются.
 * Новое поле состояния получает здесь значение по умолчанию, `SCHEMA_VERSION` ради него не поднимаем.
 * Путь ходьбы перепланируется: контент мог измениться, и старый путь может упираться в новое здание.
 * Ожидание и сон сохраняются, иначе перезапуск сервера прерывал бы их.
 */
export function hydrate(ctx: TickContext, saved: WorldState | null): WorldState {
  const base = saved?.schemaVersion === SCHEMA_VERSION ? saved : null
  const npcs: Record<string, NpcState> = {}
  const bedsTaken: Record<string, number> = {}
  for (const def of ctx.content.npcs) {
    const prev = base?.npcs[def.id] as SavedNpc | undefined
    npcs[def.id] = prev && isWalkable(ctx.grid, prev.pos) ? restoreNpc(prev, def, ctx, bedsTaken) : initialNpc(def, ctx)
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    tick: base?.tick ?? 0,
    minutes: base?.minutes ?? START_MINUTES,
    npcs,
  }
}

function restoreNpc(prev: SavedNpc, def: NpcDef, ctx: TickContext, bedsTaken: Record<string, number>): NpcState {
  return {
    ...prev,
    routeIndex: prev.routeIndex % Math.max(1, def.route.length),
    action: restoreAction(prev.action, ctx, bedsTaken),
    energy: Math.min(100, Math.max(0, prev.energy ?? balance.sleep.startEnergy)),
    sleepRetryAt: prev.sleepRetryAt ?? 0,
  }
}

/** Сбрасывает только walkTo. Сон в здании без мест (или где мест не хватает) тоже отменяется: лишние — по порядку `content.npcs`. */
function restoreAction(action: NpcState['action'], ctx: TickContext, bedsTaken: Record<string, number>): NpcState['action'] {
  if (action?.type === 'walkTo') return null
  if (action?.type !== 'sleep' || action.place === null) return action
  const beds = ctx.content.buildings.find((b) => b.id === action.place)?.beds ?? 0
  const taken = bedsTaken[action.place] ?? 0
  if (taken >= beds) return null
  bedsTaken[action.place] = taken + 1
  return action
}

function initialNpc(def: NpcDef, ctx: TickContext): NpcState {
  const home = placePosition(ctx.content, def.homeId) ?? { x: 0, y: 0 }
  return {
    pos: { ...home },
    facing: 'down',
    routeIndex: 0,
    action: null,
    energy: balance.sleep.startEnergy,
    sleepRetryAt: 0,
  }
}
