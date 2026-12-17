import type { NpcAction } from '../../../world/actions'
import type { ActivityReason } from '../../../world/actions/activity'
import type { FireMode } from '../../../world/actions/reactToFire'
import type { WorldContent } from '../../../world/content/types/world'
import { placeName } from '../../../world/core/places'
import type { EnergyLevel } from '../../../world/core/sleep'
import type { NpcState } from '../../../world/state/npc'

// Подписи действий для HUD. Новое действие без подписи не пройдёт typecheck.
type ActionLabels = {
  [K in NpcAction['type']]: (action: Extract<NpcAction, { type: K }>, content: WorldContent) => string
}

const walkVerbs = { sleep: 'идёт спать', fight: 'бежит тушить', hide: 'убегает от пожара', watch: 'идёт смотреть на пожар' }
const reactionLabels: Record<FireMode, string> = { fight: 'тушит пожар', hide: 'прячется от пожара', watch: 'смотрит на пожар' }

const activityGoing = { work: 'идёт работать', rest: 'идёт отдыхать', walk: 'идёт гулять' }
const activityHere = { work: 'работает', rest: 'отдыхает', walk: 'гуляет' }
const reasonLabels: Record<ActivityReason, string> = { tired: 'усталость', unwind: 'хочется передохнуть', whim: 'просто захотелось', bored: 'надоело прежнее', character: 'по характеру' }

const actionLabels: ActionLabels = {
  idle: () => 'ждёт',
  activity: (action, content) => {
    const where = action.place ? placeName(content, action.place) : null
    const going = action.path.length > 0
    const verb = (going ? activityGoing : activityHere)[action.kind]
    const text = where ? `${verb}${going ? ' →' : ' ·'} ${where}` : verb
    return `${text} (${reasonLabels[action.reason]})`
  },
  walkTo: (action, content) => `${action.purpose ? walkVerbs[action.purpose] : 'идёт'} → ${placeName(content, action.place)}`,
  reactToFire: (action) => reactionLabels[action.mode],
  sleep: (action, content) => (action.place ? `спит · ${placeName(content, action.place)}` : 'спит на улице'),
}

export function describeAction(action: NpcAction | null, content: WorldContent): string {
  if (!action) return 'думает, куда пойти'
  const label = actionLabels[action.type] as (action: NpcAction, content: WorldContent) => string
  return label(action, content)
}

/** Занятие жителя для карточки в HUD: действие, а пока не прошла пауза после занятого дома — ещё и приписка (во время сна и реакции на пожар её нет). */
export function describeNpc(npc: NpcState, content: WorldContent, tick: number): string {
  const text = describeAction(npc.action, content)
  const busy = npc.action?.type === 'sleep' || npc.action?.type === 'reactToFire' || (npc.action?.type === 'walkTo' && npc.action.purpose !== undefined)
  return npc.sleepRetryAt > tick && !busy ? `${text}, дом был занят` : text
}

export const energyLabels: Record<EnergyLevel, string> = {
  fresh: 'бодрый',
  normal: 'нормальный',
  tired: 'уставший',
  exhausted: 'измотанный',
}
