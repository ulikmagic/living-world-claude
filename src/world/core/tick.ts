import type { WorldContent } from '../content/types/world'
import type { WorldState } from '../state/world'
import type { Grid } from './map/pathfinding'

/** Всё, что нужно системам на такт, кроме самого состояния. */
export type TickContext = {
  content: WorldContent
  grid: Grid
  minutesPerTick: number
}

/** Система такта: меняет копию состояния на месте. */
export type System = (state: WorldState, ctx: TickContext) => void
