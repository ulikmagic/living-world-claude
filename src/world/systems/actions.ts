import { updateAction } from '../actions'
import type { System } from '../core/tick'

/** Продвигает текущее действие каждого NPC; закончившееся действие освобождает NPC. */
export const actionSystem: System = (state, ctx) => {
  for (const npc of Object.values(state.npcs)) {
    if (npc.action && updateAction(npc.action, npc, ctx) === 'done') npc.action = null
  }
}
