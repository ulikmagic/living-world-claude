import { planActivity } from '../actions/planActivity'
import { planFire } from '../actions/reactToFire'
import { planSleep } from '../actions/sleep'
import type { System } from '../core/tick'

/**
 * Свободному NPC выдаёт следующее действие: сначала пожар, потом сон, иначе выбор занятия (Utility AI). Пожар и сон сбрасывают прошлое занятие.
 * Жёсткие приоритеты сверху случайности не знают, она только в последнем звене. NPC обходятся по порядку `content.npcs`,
 * и последняя кровать достаётся первому.
 */
export const routineSystem: System = (state, ctx) => {
  for (const def of ctx.content.npcs) {
    const npc = state.npcs[def.id]
    if (!npc || npc.action !== null) continue
    const forced = planFire(state, def, npc, ctx) ?? planSleep(state, def, npc, ctx)
    if (forced) {
      // После сна или пожара занятие выбирается с чистого листа: «надоело прежнее» не указывает на занятие до них.
      npc.lastActivity = null
      npc.lastActivityStreak = 0
    }
    npc.action = forced ?? planActivity(state, def, npc, ctx)
  }
}
