import { balance } from '../balance'
import { buildingTypes } from '../content/buildingTypes'
import type { NpcDef } from '../content/types/npc'
import type { Direction, Vec2 } from '../core/geometry'
import { isBurning } from '../core/fire'
import { placePosition } from '../core/places'
import type { TickContext } from '../core/tick'
import type { NpcState } from '../state/npc'
import type { WorldState } from '../state/world'
import type { NpcAction } from './index'
import { defineAction } from './types'
import { planWalk } from './walkTo'

export type FireMode = 'fight' | 'hide' | 'watch'

/** Реагирует на пожар на месте (тушит, прячется или смотрит), пока огонь не погаснет. */
export type ReactToFireAction = { type: 'reactToFire'; mode: FireMode }

/** Как `sleep`: сама ничего не заканчивает — освобождает систему `fire`, когда пожар кончился или жителя измотало. */
export const reactToFire = defineAction<ReactToFireAction>({
  type: 'reactToFire',
  update() {
    return 'running'
  },
})

/** Реагирует ли житель на пожар: стоит на месте или идёт к нему. */
export function isReactingToFire(action: NpcState['action']): boolean {
  return action?.type === 'reactToFire' || (action?.type === 'walkTo' && action.purpose !== undefined && action.purpose !== 'sleep')
}

/**
 * Решение для свободного жителя: действие реакции либо null (не горит, не заметил, измотан).
 * Побочный эффект один: на месте тот, кто смотрит или тушит, поворачивается к зданию.
 */
export function planFire(state: WorldState, def: NpcDef, npc: NpcState, ctx: TickContext): NpcAction | null {
  const fire = state.fire
  if (!fire || !isBurning(fire) || !fire.noticedBy.includes(def.id) || npc.energy <= balance.sleep.critical) return null
  const { mode } = def.onFire
  const place = def.onFire.mode === 'fight' ? fire.buildingId : def.onFire.place
  const target = placePosition(ctx.content, place)
  const stay = (): NpcAction => {
    if (mode !== 'hide') npc.facing = faceBuilding(ctx, fire.buildingId, npc.pos) ?? npc.facing
    // Тушит только тот, кто стоит у двери: до двери не дошёл — просто смотрит.
    return { type: 'reactToFire', mode: mode === 'fight' && !(target && sameTile(target, npc.pos)) ? 'watch' : mode }
  }
  if (target && sameTile(target, npc.pos)) return stay()
  return (target && planWalk(ctx.grid, npc.pos, place, target, mode)) ?? stay()
}

function sameTile(a: Vec2, b: Vec2): boolean {
  return a.x === b.x && a.y === b.y
}

/** Куда смотреть, чтобы видеть здание: по длинной оси до его центра. */
function faceBuilding(ctx: TickContext, buildingId: string, from: Vec2): Direction | null {
  const building = ctx.content.buildings.find((b) => b.id === buildingId)
  if (!building) return null
  const { size } = buildingTypes[building.type]
  const dx = building.pos.x + size.w / 2 - 0.5 - from.x
  const dy = building.pos.y + size.h / 2 - 0.5 - from.y
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'down' : 'up'
}
