import type { NpcAction } from '../actions'
import type { Direction, Vec2 } from '../core/geometry'

/** Физическая часть NPC — то, что меняют действия. */
export type NpcBody = { pos: Vec2; facing: Direction }

/** Живое состояние жителя. Хранится в SQLite отдельной строкой (kind = 'npc'). */
export type NpcState = NpcBody & {
  /** Индекс следующего шага маршрута. */
  routeIndex: number
  /** null — NPC свободен, routine выдаст ему следующее действие. */
  action: NpcAction | null
}
