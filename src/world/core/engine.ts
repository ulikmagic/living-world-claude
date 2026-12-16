import type { System, TickContext } from './tick'
import type { WorldContent } from '../content/types/world'
import type { WorldState } from '../state/world'
import { buildGrid } from './map/pathfinding'
import { actionSystem } from '../systems/actions'
import { clockSystem } from '../systems/clock'
import { fireSystem } from '../systems/fire'
import { needsSystem } from '../systems/needs'
import { routineSystem } from '../systems/routine'

/** Порядок важен: время → потребности (энергия, пробуждение) → пожар (кто заметил, кого освободить) → текущие действия → решения для освободившихся NPC. */
export const systems: System[] = [clockSystem, needsSystem, fireSystem, actionSystem, routineSystem]

export function createContext(content: WorldContent, minutesPerTick: number): TickContext {
  return { content, grid: buildGrid(content), minutesPerTick }
}

/** Один такт мира. Исходное состояние не меняется. */
export function step(state: WorldState, ctx: TickContext): WorldState {
  const next: WorldState = JSON.parse(JSON.stringify(state))
  for (const system of systems) system(next, ctx)
  return next
}
