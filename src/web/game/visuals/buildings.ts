import type { BuildingTypeId } from '../../../world/content/buildingTypes'
import type { TileRect } from './assets'

/** Здания: куски tileset_village.png и иконки для HUD. */
export const buildingSprites: Record<BuildingTypeId, TileRect> = {
  house: { x: 11, y: 0, w: 3, h: 3 },
  bakery: { x: 12, y: 6, w: 4, h: 5 },
  tavern: { x: 16, y: 5, w: 4, h: 5 },
}

export const buildingIcons: Record<BuildingTypeId, string> = {
  house: '🏠',
  bakery: '🥖',
  tavern: '🍺',
}
