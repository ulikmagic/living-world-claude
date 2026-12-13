import type { Direction, Vec2 } from '../core/geometry'
import { findPath } from '../core/map/pathfinding'
import type { Grid } from '../core/map/pathfinding'
import { defineAction } from './types'

/** `purpose` нужен только для подписи в HUD («идёт спать»). */
export type WalkToAction = { type: 'walkTo'; place: string; path: Vec2[]; purpose?: 'sleep' }

/** Идёт к месту по заранее найденному пути: один тайл за такт. */
export const walkTo = defineAction<WalkToAction>({
  type: 'walkTo',
  update(action, npc) {
    const next = action.path.shift()
    if (!next) return 'done'
    npc.facing = directionOf(npc.pos, next)
    npc.pos = next
    return action.path.length === 0 ? 'done' : 'running'
  },
})

/** Строит действие walkTo или возвращает null, если до места не дойти. */
export function planWalk(grid: Grid, from: Vec2, place: string, target: Vec2, purpose?: 'sleep'): WalkToAction | null {
  const path = findPath(grid, from, target)
  if (!path) return null
  return purpose ? { type: 'walkTo', place, path, purpose } : { type: 'walkTo', place, path }
}

function directionOf(from: Vec2, to: Vec2): Direction {
  if (to.x > from.x) return 'right'
  if (to.x < from.x) return 'left'
  return to.y < from.y ? 'up' : 'down'
}
