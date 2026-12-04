import { describe, expect, it } from 'vitest'
import { findPath, isWalkable } from './pathfinding'
import type { Grid } from './pathfinding'

/** «#» — непроходимо, «.» — проходимо. */
function gridFrom(rows: string[]): Grid {
  const h = rows.length
  const w = rows[0]!.length
  const blocked = new Uint8Array(w * h)
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && (blocked[y * w + x] = 1)))
  return { w, h, blocked }
}

describe('findPath', () => {
  it('обходит препятствие кратчайшим путём', () => {
    const grid = gridFrom(['.....', '.###.', '.....'])
    const path = findPath(grid, { x: 0, y: 1 }, { x: 4, y: 1 })
    expect(path).toHaveLength(6)
    expect(path!.at(-1)).toEqual({ x: 4, y: 1 })
    for (const p of path!) expect(isWalkable(grid, p)).toBe(true)
  })

  it('каждый шаг — на соседний тайл', () => {
    const grid = gridFrom(['....', '.##.', '....'])
    let prev = { x: 0, y: 0 }
    for (const p of findPath(grid, prev, { x: 3, y: 2 })!) {
      expect(Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y)).toBe(1)
      prev = p
    }
  })

  it('возвращает null, если цель отрезана или занята', () => {
    const grid = gridFrom(['..#..', '..#..', '..#..'])
    expect(findPath(grid, { x: 0, y: 0 }, { x: 4, y: 0 })).toBeNull()
    expect(findPath(grid, { x: 0, y: 0 }, { x: 2, y: 1 })).toBeNull()
  })

  it('пустой путь, если уже на месте', () => {
    expect(findPath(gridFrom(['...']), { x: 1, y: 0 }, { x: 1, y: 0 })).toEqual([])
  })
})
