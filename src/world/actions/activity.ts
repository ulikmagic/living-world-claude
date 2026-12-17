import type { ActivityKind } from '../content/types/npc'
import type { Vec2 } from '../core/geometry'
import { defineAction } from './types'
import { stepAlong } from './walkTo'

/** Почему выбрано занятие (для HUD): «усталость», «хочется передохнуть», «просто захотелось», «надоело прежнее», «по характеру». */
export type ActivityReason = 'tired' | 'unwind' | 'whim' | 'bored' | 'character'

/**
 * Занятие свободного жителя. `place` — id места (работа, отдых, прогулка «в место из контента») или null (прогулка в тайл).
 * `target` и `reason` хранятся в действии, чтобы перезапуск сервера не менял планов: hydrate перестроит `path` к той же цели.
 */
export type ActivityAction = {
  type: 'activity'
  kind: ActivityKind
  place: string | null
  target: Vec2
  path: Vec2[]
  ticksLeft: number
  reason: ActivityReason
}

/** Идёт к цели, пока путь не пуст; потом `ticksLeft` тактов занят на месте. */
export const activity = defineAction<ActivityAction>({
  type: 'activity',
  update(action, npc) {
    if (stepAlong(action.path, npc)) return 'running'
    action.ticksLeft -= 1
    return action.ticksLeft <= 0 ? 'done' : 'running'
  },
})

/** Идёт ли житель к цели занятия. */
export function isGoing(action: ActivityAction): boolean {
  return action.path.length > 0
}
