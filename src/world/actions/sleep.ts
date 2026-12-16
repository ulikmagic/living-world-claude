import { balance } from '../balance'
import type { NpcDef } from '../content/types/npc'
import { inSleepWindow, sleepersIn } from '../core/sleep'
import { placePosition } from '../core/places'
import type { TickContext } from '../core/tick'
import type { NpcState } from '../state/npc'
import type { WorldState } from '../state/world'
import type { NpcAction } from './index'
import { defineAction } from './types'
import { planWalk } from './walkTo'

/** `place` — id здания, где NPC спит внутри; null — спит на улице, где стоит. */
export type SleepAction = { type: 'sleep'; place: string | null }

/**
 * Спит, пока его не разбудят. Просыпается NPC не здесь: update не знает ни энергии, ни времени суток,
 * поэтому пробуждение решает система needs.
 */
export const sleep = defineAction<SleepAction>({
  type: 'sleep',
  update() {
    return 'running'
  },
})

/**
 * Решение лечь для свободного NPC: действие (спать или идти к дому) либо null — выбирать занятие.
 * Побочный эффект один: «дом занят» откладывает следующую попытку (`npc.sleepRetryAt`).
 */
export function planSleep(state: WorldState, def: NpcDef, npc: NpcState, ctx: TickContext): NpcAction | null {
  const critical = npc.energy <= balance.sleep.critical
  const tiredEnough = inSleepWindow(def.sleep, state.minutes) || npc.energy < def.sleep.urgeAt
  if (!critical && !(tiredEnough && state.tick >= npc.sleepRetryAt)) return null

  const noBed = (): NpcAction | null => {
    if (critical) return { type: 'sleep', place: null }
    npc.sleepRetryAt = state.tick + balance.sleep.retryTicks
    return null
  }
  const door = placePosition(ctx.content, def.homeId)
  if (!door) return noBed()
  if (npc.pos.x === door.x && npc.pos.y === door.y) {
    // Место проверяем у двери, а не при решении: видно, что пришёл — и занято.
    const beds = ctx.content.buildings.find((b) => b.id === def.homeId)?.beds ?? 0
    return sleepersIn(state, def.homeId).length < beds ? { type: 'sleep', place: def.homeId } : noBed()
  }
  return planWalk(ctx.grid, npc.pos, def.homeId, door, 'sleep') ?? noBed()
}
