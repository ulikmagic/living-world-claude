import { buildingTypes } from '../content/buildingTypes'
import type { Vec2 } from './geometry'
import type { WorldContent } from '../content/types/world'

/** Тайл, куда NPC идёт, чтобы «прийти» в место: перед дверью здания или сам ориентир. */
export function placePosition(content: WorldContent, id: string): Vec2 | null {
  const building = content.buildings.find((b) => b.id === id)
  if (building) {
    const door = buildingTypes[building.type].door
    return { x: building.pos.x + door.x, y: building.pos.y + door.y }
  }
  return content.landmarks.find((l) => l.id === id)?.pos ?? null
}

/** id места, у которого стоит NPC, или null, если он в пути. */
export function placeAt(content: WorldContent, pos: Vec2): string | null {
  const ids = [...content.buildings.map((b) => b.id), ...content.landmarks.map((l) => l.id)]
  return (
    ids.find((id) => {
      const p = placePosition(content, id)
      return p !== null && p.x === pos.x && p.y === pos.y
    }) ?? null
  )
}

/** Человеческое название места для подписей. */
export function placeName(content: WorldContent, id: string): string {
  return (
    content.buildings.find((b) => b.id === id)?.name ??
    content.landmarks.find((l) => l.id === id)?.name ??
    id
  )
}
