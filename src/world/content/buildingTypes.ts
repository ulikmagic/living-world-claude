import type { Size, Vec2 } from '../core/geometry'

export type BuildingType = {
  /** Размер «следа» на карте: эти тайлы непроходимы. */
  size: Size
  /** Тайл перед дверью относительно левого верхнего угла здания (снаружи «следа»). */
  door: Vec2
}

/** Реестр типов зданий. Картинку для каждого типа задаёт src/web/game/visuals.ts. */
export const buildingTypes = {
  house: { size: { w: 3, h: 3 }, door: { x: 1, y: 3 } },
  bakery: { size: { w: 4, h: 5 }, door: { x: 1, y: 5 } },
  tavern: { size: { w: 4, h: 5 }, door: { x: 1, y: 5 } },
} satisfies Record<string, BuildingType>

export type BuildingTypeId = keyof typeof buildingTypes
