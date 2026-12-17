import type { FireState } from './fire'
import type { NpcState } from './npc'

export const SCHEMA_VERSION = 1

/**
 * Живое состояние мира. Каждый вид состояния — свой файл в этой папке.
 * Должно оставаться обычным JSON: уходит в SQLite и по SSE.
 */
export type WorldState = {
  schemaVersion: number
  tick: number
  /** Зерно псевдослучайности мира (см. core/chance.ts). В старом сохранении поля нет: hydrate подставляет 0. */
  seed: number
  /** Игровые минуты с начала мира. */
  minutes: number
  npcs: Record<string, NpcState>
  /** Текущий пожар или null. В старом сохранении поля нет: hydrate подставляет null. */
  fire: FireState | null
}
