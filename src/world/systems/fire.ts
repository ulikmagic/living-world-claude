import { isReactingToFire } from '../actions/reactToFire'
import { balance } from '../balance'
import { placePosition } from '../core/places'
import type { System } from '../core/tick'

/**
 * Такт пожара. Порядок: дым → кто заметил → измотанные бросают реакцию → огонь убывает (тушащие помогают) →
 * погас: реакцию бросают все, включая идущих (о конце пожара узнают сразу). Сами реакции выдаёт routine (planFire).
 */
export const fireSystem: System = (state, ctx) => {
  const fire = state.fire
  if (!fire) return

  if (fire.left <= 0) {
    fire.smokeLeft -= 1
    if (fire.smokeLeft <= 0) state.fire = null
    return
  }

  const door = placePosition(ctx.content, fire.buildingId)
  const npcs = ctx.content.npcs.flatMap((def) => (state.npcs[def.id] ? [{ id: def.id, npc: state.npcs[def.id]! }] : []))

  for (const { id, npc } of npcs) {
    if (fire.noticedBy.includes(id) || npc.action?.type === 'sleep' || npc.energy <= balance.sleep.critical || !door) continue
    if (Math.abs(npc.pos.x - door.x) + Math.abs(npc.pos.y - door.y) > balance.fire.noticeRadius) continue
    fire.noticedBy.push(id)
    npc.action = null
  }

  for (const { npc } of npcs) {
    if (npc.energy <= balance.sleep.critical && isReactingToFire(npc.action)) npc.action = null
  }

  // Тушащих не храним: это те, кто сейчас стоит у двери в режиме fight.
  const extinguishers = npcs.filter(
    ({ npc }) => npc.action?.type === 'reactToFire' && npc.action.mode === 'fight' && door && npc.pos.x === door.x && npc.pos.y === door.y,
  )
  for (const { id } of extinguishers) if (!fire.helpedBy.includes(id)) fire.helpedBy.push(id)
  fire.left = Math.max(0, fire.left - 1 - balance.fire.helpBonus * extinguishers.length)

  if (fire.left === 0) for (const { npc } of npcs) if (isReactingToFire(npc.action)) npc.action = null
}
