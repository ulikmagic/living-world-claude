import type { NpcAction } from '../../../world/actions'
import type { WorldContent } from '../../../world/content/types/world'
import { placeName } from '../../../world/core/places'
import type { EnergyLevel } from '../../../world/core/sleep'
import type { NpcState } from '../../../world/state/npc'

// Подписи действий для HUD. Новое действие без подписи не пройдёт typecheck.
type ActionLabels = {
  [K in NpcAction['type']]: (action: Extract<NpcAction, { type: K }>, content: WorldContent) => string
}

const actionLabels: ActionLabels = {
  idle: () => 'отдыхает',
  walkTo: (action, content) =>
    `${action.purpose === 'sleep' ? 'идёт спать' : 'идёт'} → ${placeName(content, action.place)}`,
  sleep: (action, content) => (action.place ? `спит · ${placeName(content, action.place)}` : 'спит на улице'),
}

export function describeAction(action: NpcAction | null, content: WorldContent): string {
  if (!action) return 'думает, куда пойти'
  const label = actionLabels[action.type] as (action: NpcAction, content: WorldContent) => string
  return label(action, content)
}

/** Занятие жителя для карточки в HUD: действие, а пока не прошла пауза после занятого дома — ещё и приписка. */
export function describeNpc(npc: NpcState, content: WorldContent, tick: number): string {
  const text = describeAction(npc.action, content)
  const goingToBed = npc.action?.type === 'sleep' || (npc.action?.type === 'walkTo' && npc.action.purpose === 'sleep')
  return npc.sleepRetryAt > tick && !goingToBed ? `${text}, дом был занят` : text
}

export const energyLabels: Record<EnergyLevel, string> = {
  fresh: 'бодрый',
  normal: 'нормальный',
  tired: 'уставший',
  exhausted: 'измотанный',
}
