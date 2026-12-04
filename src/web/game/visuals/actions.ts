import type { NpcAction } from '../../../world/actions'
import type { WorldContent } from '../../../world/content/types/world'
import { placeName } from '../../../world/core/places'

// Подписи действий для HUD. Новое действие без подписи не пройдёт typecheck.
type ActionLabels = {
  [K in NpcAction['type']]: (action: Extract<NpcAction, { type: K }>, content: WorldContent) => string
}

const actionLabels: ActionLabels = {
  idle: () => 'отдыхает',
  walkTo: (action, content) => `идёт → ${placeName(content, action.place)}`,
}

export function describeAction(action: NpcAction | null, content: WorldContent): string {
  if (!action) return 'думает, куда пойти'
  const label = actionLabels[action.type] as (action: NpcAction, content: WorldContent) => string
  return label(action, content)
}
