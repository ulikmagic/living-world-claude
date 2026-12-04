import type { Size } from '../core/geometry'

export type PropType = {
  size: Size
  /** Можно ли сквозь него пройти. */
  blocks: boolean
}

/** Реестр декора: деревья, кусты, статуи. Картинки — в src/web/game/visuals.ts. */
export const propTypes = {
  bigTree: { size: { w: 4, h: 3 }, blocks: true },
  tree: { size: { w: 2, h: 2 }, blocks: true },
  bush: { size: { w: 1, h: 1 }, blocks: true },
  stump: { size: { w: 1, h: 1 }, blocks: true },
  frogStatue: { size: { w: 2, h: 2 }, blocks: true },
  sprout: { size: { w: 1, h: 1 }, blocks: false },
} satisfies Record<string, PropType>

export type PropTypeId = keyof typeof propTypes
