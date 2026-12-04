import type { PropTypeId } from '../../../world/content/propTypes'
import type { TileRect } from './assets'

/** Декор: куски tileset_village.png. */
export const propSprites: Record<PropTypeId, TileRect> = {
  bigTree: { x: 0, y: 6, w: 4, h: 3 },
  tree: { x: 4, y: 6, w: 2, h: 2 },
  bush: { x: 4, y: 5, w: 1, h: 1 },
  stump: { x: 7, y: 7, w: 1, h: 1 },
  frogStatue: { x: 9, y: 5, w: 2, h: 2 },
  sprout: { x: 4, y: 8, w: 1, h: 1 },
}
