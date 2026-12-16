import { balance } from '../balance'
import type { NpcDef } from '../content/types/npc'
import { inSleepWindow } from '../core/sleep'
import type { System } from '../core/tick'
import type { NpcState } from '../state/npc'

/** Энергия за игровой час: бодрствующий теряет (отдыхающий на месте медленнее), спящий набирает (дома быстрее, чем на улице). */
function energyPerHour(action: NpcState['action']): number {
  if (action?.type === 'activity' && action.kind === 'rest' && action.path.length === 0) return -balance.activity.restDrainPerHour
  if (action?.type !== 'sleep') return -balance.sleep.drainPerHour
  return action.place === null ? balance.sleep.outsideGainPerHour : balance.sleep.gainPerHour
}

/**
 * Пора ли просыпаться. В доме спят до `wakeAt`, но не раньше конца своего окна. На улице не выспаться:
 * там только дрёма до `outsideWakeAt`, окно не учитывается. Дальше решает routine: если всё ещё хочется спать,
 * у двери снова пробует лечь в дом.
 */
function shouldWake(npc: NpcState, def: NpcDef, minutes: number): boolean {
  if (npc.action?.type !== 'sleep') return false
  if (npc.action.place === null) return npc.energy >= balance.sleep.outsideWakeAt
  return npc.energy >= def.sleep.wakeAt && !inSleepWindow(def.sleep, minutes)
}

/**
 * Потребности: энергия и пробуждение. Ложится NPC в routine, а встаёт здесь: действие sleep не знает ни энергии,
 * ни времени суток. В доме просыпается только отдохнувший и вне своего окна сна, поэтому «проснулся — лёг» не бывает.
 */
export const needsSystem: System = (state, ctx) => {
  const hours = ctx.minutesPerTick / 60
  for (const def of ctx.content.npcs) {
    const npc = state.npcs[def.id]
    if (!npc) continue
    npc.energy = Math.min(100, Math.max(0, npc.energy + energyPerHour(npc.action) * hours))
    if (shouldWake(npc, def, state.minutes)) npc.action = null
  }
}
