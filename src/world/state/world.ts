import type { NpcState } from './npc'

export const SCHEMA_VERSION = 1

/**
 * Живое состояние мира. Каждый вид состояния — свой файл в этой папке.
 * Должно оставаться обычным JSON: уходит в SQLite и по SSE.
 */
export type WorldState = {
  schemaVersion: number
  tick: number
  /** Игровые минуты с начала мира. */
  minutes: number
  npcs: Record<string, NpcState>
}
