import { planWalk } from '../actions/walkTo'
import { balance } from '../balance'
import type { NpcDef } from '../content/types/npc'
import type { NpcState } from '../state/npc'
import type { System, TickContext } from '../core/tick'
import { placePosition } from '../core/places'

/**
 * Свободному NPC выдаёт следующий шаг маршрута: сначала дойти до места, потом подождать там.
 * В итерации 1 на смену маршрутам придут расписания по времени суток.
 */
export const routineSystem: System = (state, ctx) => {
  for (const def of ctx.content.npcs) {
    const npc = state.npcs[def.id]
    if (npc && npc.action === null) npc.action = nextAction(npc, def, ctx)
  }
}

function nextAction(npc: NpcState, def: NpcDef, ctx: TickContext): NpcState['action'] {
  const step = def.route[npc.routeIndex % def.route.length]
  if (!step) return { type: 'idle', ticksLeft: balance.routine.idleWithoutRoute }
  const target = placePosition(ctx.content, step.place)
  if (target && target.x === npc.pos.x && target.y === npc.pos.y) {
    advance(npc, def)
    return { type: 'idle', ticksLeft: Math.max(1, step.wait) }
  }
  const walk = target && planWalk(ctx.grid, npc.pos, step.place, target)
  if (walk) return walk
  // До места не дойти — пропускаем шаг, чтобы NPC не застрял.
  advance(npc, def)
  return { type: 'idle', ticksLeft: balance.routine.idleWhenUnreachable }
}

function advance(npc: NpcState, def: NpcDef) {
  npc.routeIndex = (npc.routeIndex + 1) % def.route.length
}
