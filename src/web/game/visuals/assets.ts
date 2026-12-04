/** Общие константы картинок: размер тайла и пути к файлам ассетов. */
export const TILE = 16
export const ASSETS = 'assets/ninja-adventure'

/** Прямоугольник в тайлсете, в тайлах. */
export type TileRect = { x: number; y: number; w: number; h: number }

export const images = {
  floor: `${ASSETS}/tileset_floor.png`,
  village: `${ASSETS}/tileset_village.png`,
  shadow: `${ASSETS}/characters/shadow.png`,
}
