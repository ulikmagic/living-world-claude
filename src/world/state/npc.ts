import type { NpcAction } from '../actions'
import type { ActivityKind } from '../content/types/npc'
import type { Direction, Vec2 } from '../core/geometry'

/** Физическая часть NPC — то, что меняют действия. */
export type NpcBody = { pos: Vec2; facing: Direction }

/** Живое состояние жителя. Хранится в SQLite отдельной строкой (kind = 'npc'). */
export type NpcState = NpcBody & {
  /** Прошлое выбранное занятие: следующий выбор штрафует повтор. null — ещё не выбирал. */
  lastActivity: ActivityKind | null
  /** Сколько раз подряд выбрано `lastActivity`: штраф за повтор растёт степенью. В старом сохранении поля нет: hydrate подставляет 0. */
  lastActivityStreak: number
  /** null — NPC свободен, routine выдаст ему следующее действие. */
  action: NpcAction | null
  /** Энергия 0–100, дробная. */
  energy: number
  /** Номер такта, раньше которого NPC не пытается лечь (дом был занят). 0 — ограничения нет. */
  sleepRetryAt: number
}
