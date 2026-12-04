import { daylight } from '../../../world/core/time'

export const NIGHT_COLOR = 0x0b1633
const NIGHT_MAX_ALPHA = 0.55

/** Насколько затемнить мир в это игровое время. */
export function nightAlpha(minutes: number): number {
  return (1 - daylight(minutes)) * NIGHT_MAX_ALPHA
}
