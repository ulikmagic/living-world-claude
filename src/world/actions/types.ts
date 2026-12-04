import type { NpcBody } from '../state/npc'
import type { TickContext } from '../core/tick'

export type ActionStatus = 'running' | 'done'

/**
 * Действие NPC. Каждое действие — отдельный файл в этой папке и строка в реестре (index.ts).
 * update вызывается раз в такт: может менять action и npc и возвращает 'done', когда действие закончилось.
 */
export interface ActionDefinition<A extends { type: string }> {
  readonly type: A['type']
  update(action: A, npc: NpcBody, ctx: TickContext): ActionStatus
}

export function defineAction<A extends { type: string }>(def: ActionDefinition<A>): ActionDefinition<A> {
  return def
}
