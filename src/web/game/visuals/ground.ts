import type { WorldContent } from '../../../world/content/types/world'

// Земля: tileset_floor.png, 22 тайла в ширину.
const FLOOR_COLUMNS = 22
const floor = (col: number, row: number) => row * FLOOR_COLUMNS + col

/** Трава: чаще гладкая, иногда с травинками. */
export const grassTiles = [
  floor(0, 12), floor(0, 12), floor(0, 12), floor(0, 12), floor(0, 12),
  floor(1, 12), floor(2, 12), floor(3, 12), floor(4, 12), floor(2, 11), floor(3, 11),
]

/** Тайл дорожки по маске соседей-дорожек: север = 1, восток = 2, юг = 4, запад = 8. */
export const pathTiles: Record<number, number> = {
  0: floor(3, 10), // одиночный тайл
  1: floor(3, 9), // конец, дорожка уходит на север
  2: floor(0, 10), // конец, дорожка уходит на восток
  3: floor(0, 9), // угол север + восток
  4: floor(3, 7), // конец, дорожка уходит на юг
  5: floor(3, 8), // вертикаль
  6: floor(0, 7), // угол восток + юг
  7: floor(0, 8), // левый край
  8: floor(2, 10), // конец, дорожка уходит на запад
  9: floor(2, 9), // угол север + запад
  10: floor(1, 10), // горизонталь
  11: floor(1, 9), // нижний край
  12: floor(2, 7), // угол юг + запад
  13: floor(2, 8), // правый край
  14: floor(1, 7), // верхний край
  15: floor(1, 8), // середина
}

export function groundTile(content: WorldContent, x: number, y: number): number {
  const isPath = (cx: number, cy: number) => content.ground[cy]?.[cx] === 'path'
  if (!isPath(x, y)) return grassTiles[hash(x, y) % grassTiles.length]!
  const mask =
    (isPath(x, y - 1) ? 1 : 0) | (isPath(x + 1, y) ? 2 : 0) | (isPath(x, y + 1) ? 4 : 0) | (isPath(x - 1, y) ? 8 : 0)
  return pathTiles[mask]!
}

/** Детерминированный «случайный» выбор варианта травы: карта одинакова при каждой загрузке. */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}
