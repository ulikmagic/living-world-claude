import type { NpcBody } from '../state/npc'
import type { TickContext } from '../core/tick'
import { activity } from './activity'
import { idle } from './idle'
import { reactToFire } from './reactToFire'
import { sleep } from './sleep'
import type { ActionDefinition, ActionStatus } from './types'
import { walkTo } from './walkTo'

/** Реестр действий NPC. Новое действие = файл рядом + строка здесь. */
export const actions = { idle, walkTo, sleep, reactToFire, activity }

type Registry = typeof actions
export type ActionType = keyof Registry
/** Объединение всех действий, выводится из реестра. */
export type NpcAction = {
  [K in ActionType]: Registry[K] extends ActionDefinition<infer A> ? A : never
}[ActionType]

export function updateAction(action: NpcAction, npc: NpcBody, ctx: TickContext): ActionStatus {
  const def: ActionDefinition<NpcAction> = actions[action.type]
  return def.update(action, npc, ctx)
}
