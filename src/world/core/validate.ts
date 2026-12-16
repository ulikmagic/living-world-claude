import { balance } from '../balance'
import { buildingTypes } from '../content/buildingTypes'
import { propTypes } from '../content/propTypes'
import type { Size, Vec2 } from './geometry'
import type { WorldContent } from '../content/types/world'
import { buildGrid, findPath, isWalkable } from './map/pathfinding'
import { placePosition } from './places'

/** Проверяет контент мира. Возвращает список ошибок; пустой список — всё в порядке. */
export function validateContent(content: WorldContent): string[] {
  const errors: string[] = []
  const { w, h } = content.size
  if (content.ground.length !== h || content.ground.some((row) => row.length !== w)) {
    errors.push(`Карта должна быть ${w}×${h}, все строки одной длины`)
  }

  // Здания и ориентиры делят одно пространство id — это «места» для занятий.
  const placeIds = [...content.buildings.map((b) => b.id), ...content.landmarks.map((l) => l.id)]
  const npcIds = content.npcs.map((n) => n.id)
  for (const ids of [placeIds, npcIds]) {
    const seen = new Set<string>()
    for (const id of ids) {
      if (seen.has(id)) errors.push(`Повторяющийся id: ${id}`)
      seen.add(id)
    }
  }

  // Здания и декор — в пределах карты, на траве и без наложений.
  const occupied = new Map<string, string>()
  const occupy = (label: string, pos: Vec2, size: Size) => {
    for (let y = pos.y; y < pos.y + size.h; y++) {
      for (let x = pos.x; x < pos.x + size.w; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) {
          errors.push(`${label} выходит за карту в (${x},${y})`)
          return
        }
        if (content.ground[y]?.[x] === 'path') errors.push(`${label} стоит на дорожке в (${x},${y})`)
        const other = occupied.get(`${x},${y}`)
        if (other) errors.push(`${label} пересекается с «${other}» в (${x},${y})`)
        occupied.set(`${x},${y}`, label)
      }
    }
  }
  for (const b of content.buildings) occupy(`здание ${b.id}`, b.pos, buildingTypes[b.type].size)
  for (const p of content.props) occupy(`декор ${p.type} (${p.pos.x},${p.pos.y})`, p.pos, propTypes[p.type].size)

  // К каждому месту можно подойти, и все места достижимы друг из друга.
  const grid = buildGrid(content)
  const reachable: Vec2[] = []
  for (const id of placeIds) {
    const pos = placePosition(content, id)
    if (pos && isWalkable(grid, pos)) reachable.push(pos)
    else errors.push(`К месту ${id} не подойти: тайл перед ним занят или за картой`)
  }
  const [first, ...rest] = reachable
  if (first) {
    for (const pos of rest) {
      if (!findPath(grid, first, pos)) errors.push(`Место в (${pos.x},${pos.y}) недостижимо`)
    }
  }

  // NPC ссылаются только на существующие места.
  for (const npc of content.npcs) {
    if (!placeIds.includes(npc.homeId)) errors.push(`У NPC ${npc.id} несуществующий дом ${npc.homeId}`)
    if (!placeIds.includes(npc.work.place)) errors.push(`У NPC ${npc.id} неизвестное место работы ${npc.work.place}`)
    if (!placeIds.includes(npc.restPlace)) errors.push(`У NPC ${npc.id} неизвестное место отдыха ${npc.restPlace}`)
    const [workFrom, workTo] = npc.work.hours
    if (!(0 <= workFrom && workFrom < workTo && workTo <= 24)) errors.push(`У NPC ${npc.id} рабочие часы должны быть 0 ≤ from < to ≤ 24`)
    const likes = Object.values(npc.likes)
    if (likes.some((x) => !(x >= 0)) || likes.every((x) => x === 0)) errors.push(`У NPC ${npc.id} склонности к занятиям должны быть ≥ 0 и не все нули`)
    const home = content.buildings.find((b) => b.id === npc.homeId)
    if (placeIds.includes(npc.homeId) && (home?.beds ?? 0) < 1) {
      errors.push(`Дом ${npc.homeId} NPC ${npc.id} должен быть зданием с кроватями (beds ≥ 1)`)
    }
    if (npc.onFire.mode !== 'fight' && !placeIds.includes(npc.onFire.place)) {
      errors.push(`У NPC ${npc.id} в onFire неизвестное место ${npc.onFire.place}`)
    }
    const { urgeAt, wakeAt, window } = npc.sleep
    if (!(balance.sleep.critical < urgeAt && urgeAt < wakeAt && wakeAt <= 100)) {
      errors.push(`У NPC ${npc.id} должно быть critical < urgeAt < wakeAt ≤ 100`)
    }
    if (window && window.some((hour) => !(hour >= 0 && hour <= 23))) {
      errors.push(`У NPC ${npc.id} часы окна сна вне диапазона 0–23`)
    }
  }
  return errors
}
