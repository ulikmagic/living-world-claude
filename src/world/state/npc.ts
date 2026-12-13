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
  /** Энергия 0–100, дробная. */
  energy: number
  /** Номер такта, раньше которого NPC не пытается лечь (дом был занят). 0 — ограничения нет. */
  sleepRetryAt: number
}
