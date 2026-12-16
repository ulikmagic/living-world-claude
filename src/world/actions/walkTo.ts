import type { Direction, Vec2 } from '../core/geometry'
import { findPath } from '../core/map/pathfinding'
import type { Grid } from '../core/map/pathfinding'
import type { NpcBody } from '../state/npc'
import type { FireMode } from './reactToFire'
import { defineAction } from './types'

/** Зачем идёт: «спать» или реакция на пожар. Нужно для подписи в HUD и чтобы пожар знал, кого освободить. */
export type WalkPurpose = 'sleep' | FireMode
export type WalkToAction = { type: 'walkTo'; place: string; path: Vec2[]; purpose?: WalkPurpose }

/** Идёт к месту по заранее найденному пути: один тайл за такт. */
export const walkTo = defineAction<WalkToAction>({
  type: 'walkTo',
  update(action, npc) {
    stepAlong(action.path, npc)
    return action.path.length === 0 ? 'done' : 'running'
  },
})

/** Один шаг по пути (общий для walkTo и activity): false, если путь уже пуст. */
export function stepAlong(path: Vec2[], npc: NpcBody): boolean {
  const next = path.shift()
  if (!next) return false
  npc.facing = directionOf(npc.pos, next)
  npc.pos = next
  return true
}

/** Строит действие walkTo или возвращает null, если до места не дойти. */
export function planWalk(grid: Grid, from: Vec2, place: string, target: Vec2, purpose?: WalkPurpose): WalkToAction | null {
  const path = findPath(grid, from, target)
  if (!path) return null
  return purpose ? { type: 'walkTo', place, path, purpose } : { type: 'walkTo', place, path }
}

function directionOf(from: Vec2, to: Vec2): Direction {
  if (to.x > from.x) return 'right'
  if (to.x < from.x) return 'left'
  return to.y < from.y ? 'up' : 'down'
}
