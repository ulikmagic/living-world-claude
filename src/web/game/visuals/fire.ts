import type { NpcAction } from '../../../world/actions'
import type { FireMode } from '../../../world/actions/reactToFire'
import type { WorldContent } from '../../../world/content/types/world'
import { isBurning } from '../../../world/core/fire'
import type { FireState } from '../../../world/state/fire'

/** Значок над головой при реакции на пожар (в пути и на месте). */
export const fireBadges: Record<FireMode, string> = { fight: '💦', hide: '😱', watch: '👀' }

/** Единственный значок над головой жителя или null: сон на улице или реакция на пожар. */
export function npcBadge(action: NpcAction | null): string | null {
  if (action?.type === 'sleep') return action.place === null ? '💤' : null
  if (action?.type === 'reactToFire') return fireBadges[action.mode]
  if (action?.type === 'walkTo' && action.purpose && action.purpose !== 'sleep') return fireBadges[action.purpose]
  return null
}

/** Строка пожара в HUD: «горит» пока огонь, итог пока дым. */
export function describeFire(fire: FireState, content: WorldContent): string {
  if (isBurning(fire)) return 'горит'
  const names = fire.helpedBy.map((id) => content.npcs.find((n) => n.id === id)?.name ?? id)
  if (names.length > 0) return `потушен, ${names.length === 1 ? 'помогла' : 'помогли'}: ${names.join(', ')}`
  return fire.noticedBy.length > 0 ? 'догорел сам' : 'догорел сам, никто не заметил'
}
