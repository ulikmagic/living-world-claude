import { buildingTypes } from '../../content/buildingTypes'
import { propTypes } from '../../content/propTypes'
import type { Size, Vec2 } from '../geometry'
import type { WorldContent } from '../../content/types/world'

/** Сетка проходимости. Вычисляется из контента один раз при старте. */
export type Grid = { w: number; h: number; blocked: Uint8Array }

export function buildGrid(content: WorldContent): Grid {
  const { w, h } = content.size
  const blocked = new Uint8Array(w * h)
  const block = (pos: Vec2, size: Size) => {
    for (let y = pos.y; y < pos.y + size.h; y++) {
      for (let x = pos.x; x < pos.x + size.w; x++) {
        if (x >= 0 && y >= 0 && x < w && y < h) blocked[y * w + x] = 1
      }
    }
  }
  for (const b of content.buildings) block(b.pos, buildingTypes[b.type].size)
  for (const p of content.props) {
    const type = propTypes[p.type]
    if (type.blocks) block(p.pos, type.size)
  }
  return { w, h, blocked }
}

export function isWalkable(grid: Grid, p: Vec2): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < grid.w && p.y < grid.h && grid.blocked[p.y * grid.w + p.x] === 0
}

const STEPS: Vec2[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
]

/** Кратчайший путь поиском в ширину: тайлы после `from` до `to` включительно, или null, если не дойти. */
export function findPath(grid: Grid, from: Vec2, to: Vec2): Vec2[] | null {
  if (!isWalkable(grid, to)) return null
  if (from.x === to.x && from.y === to.y) return []
  const start = from.y * grid.w + from.x
  const goal = to.y * grid.w + to.x
  const prev = new Int32Array(grid.w * grid.h).fill(-1)
  prev[start] = start
  const queue = [start]
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]!
    if (cur === goal) break
    const cx = cur % grid.w
    const cy = Math.floor(cur / grid.w)
    for (const s of STEPS) {
      const next = { x: cx + s.x, y: cy + s.y }
      if (!isWalkable(grid, next)) continue
      const ni = next.y * grid.w + next.x
      if (prev[ni] !== -1) continue
      prev[ni] = cur
      queue.push(ni)
    }
  }
  if (prev[goal] === -1) return null
  const path: Vec2[] = []
  for (let i = goal; i !== start; i = prev[i]!) path.push({ x: i % grid.w, y: Math.floor(i / grid.w) })
  return path.reverse()
}
