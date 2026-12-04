import type { System } from '../core/tick'

export const clockSystem: System = (state, ctx) => {
  state.tick += 1
  state.minutes += ctx.minutesPerTick
}
