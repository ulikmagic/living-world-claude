import { balance } from '../balance'
import type { NpcDef } from '../content/types/npc'
import type { FireState } from '../state/fire'
import type { NpcState } from '../state/npc'
import type { TickContext } from './tick'
import type { WorldState } from '../state/world'
import { SCHEMA_VERSION } from '../state/world'
import { isBurning } from './fire'
import type { ActivityAction } from '../actions/activity'
import type { Vec2 } from './geometry'
import { findPath, isWalkable } from './map/pathfinding'
import { placePosition } from './places'
import { START_MINUTES } from './time'

/** Житель из сохранения: поля, добавленные позже, в старых сохранениях отсутствуют. */
type SavedNpc = Omit<NpcState, 'energy' | 'sleepRetryAt' | 'lastActivity' | 'lastActivityStreak'> & Partial<Pick<NpcState, 'energy' | 'sleepRetryAt' | 'lastActivity' | 'lastActivityStreak'>> & { routeIndex?: number }

/**
 * Склеивает контент и сохранённое состояние.
 * Новые NPC из контента получают начальное состояние, удалённые отбрасываются.
 * Новое поле состояния получает здесь значение по умолчанию, `SCHEMA_VERSION` ради него не поднимаем.
 * Путь ходьбы перепланируется: контент мог измениться, и старый путь может упираться в новое здание.
 * Ожидание и сон сохраняются, иначе перезапуск сервера прерывал бы их. Занятие (activity) сохраняет цель и причину, путь к цели перестраивается.
 * `seed` — зерно нового мира (сервер передаёт случайное, тесты фиксированное); у загруженного мира берётся сохранённое, у старого сохранения без зерна — 0.
 */
export function hydrate(ctx: TickContext, saved: WorldState | null, seed = 0): WorldState {
  const base = saved?.schemaVersion === SCHEMA_VERSION ? saved : null
  const npcs: Record<string, NpcState> = {}
  const bedsTaken: Record<string, number> = {}
  const fire = restoreFire(base?.fire, ctx)
  for (const def of ctx.content.npcs) {
    const prev = base?.npcs[def.id] as SavedNpc | undefined
    npcs[def.id] = prev && isWalkable(ctx.grid, prev.pos) ? restoreNpc(prev, def, ctx, bedsTaken, isBurning(fire)) : initialNpc(def, ctx)
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    tick: base?.tick ?? 0,
    minutes: base?.minutes ?? START_MINUTES,
    seed: base ? (base.seed ?? 0) : seed,
    npcs,
    fire,
  }
}

/** Пожар из сохранения (в старом поля нет); если здания больше нет в контенте — отбрасывается. */
function restoreFire(saved: FireState | null | undefined, ctx: TickContext): FireState | null {
  if (!saved || !ctx.content.buildings.some((b) => b.id === saved.buildingId)) return null
  const known = (ids: string[]) => ids.filter((id) => ctx.content.npcs.some((n) => n.id === id))
  return { ...saved, noticedBy: known(saved.noticedBy), helpedBy: known(saved.helpedBy) }
}

function restoreNpc(prev: SavedNpc, def: NpcDef, ctx: TickContext, bedsTaken: Record<string, number>, burning: boolean): NpcState {
  const { routeIndex: _oldRoute, ...rest } = prev
  return {
    ...rest,
    lastActivity: prev.lastActivity ?? null,
    lastActivityStreak: prev.lastActivityStreak ?? 0,
    action: restoreAction(prev.action, prev.pos, ctx, bedsTaken, burning),
    energy: Math.min(100, Math.max(0, prev.energy ?? balance.sleep.startEnergy)),
    sleepRetryAt: prev.sleepRetryAt ?? 0,
  }
}

/** Сбрасывает walkTo, а реакцию на пожар — если огонь уже не горит (идущие к месту перепланируются по `noticedBy`). Сон в здании без мест (или где мест не хватает) тоже отменяется: лишние — по порядку `content.npcs`. */
function restoreAction(action: NpcState['action'], pos: Vec2, ctx: TickContext, bedsTaken: Record<string, number>, burning: boolean): NpcState['action'] {
  if (action?.type === 'walkTo') return null
  if (action?.type === 'activity') return restoreActivity(action, pos, ctx)
  if (action?.type === 'reactToFire') return burning ? action : null
  if (action?.type !== 'sleep' || action.place === null) return action
  const beds = ctx.content.buildings.find((b) => b.id === action.place)?.beds ?? 0
  const taken = bedsTaken[action.place] ?? 0
  if (taken >= beds) return null
  bedsTaken[action.place] = taken + 1
  return action
}

/** Идущий на занятие получает новый путь к той же цели (контент мог измениться); недостижимая цель — занятие сбрасывается. Стоящий на месте остаётся как есть. */
function restoreActivity(action: ActivityAction, pos: Vec2, ctx: TickContext): NpcState['action'] {
  if (action.path.length === 0) return action
  const path = findPath(ctx.grid, pos, action.target)
  return path ? { ...action, path } : null
}

function initialNpc(def: NpcDef, ctx: TickContext): NpcState {
  const home = placePosition(ctx.content, def.homeId) ?? { x: 0, y: 0 }
  return {
    pos: { ...home },
    facing: 'down',
    lastActivity: null,
    lastActivityStreak: 0,
    action: null,
    energy: balance.sleep.startEnergy,
    sleepRetryAt: 0,
  }
}
