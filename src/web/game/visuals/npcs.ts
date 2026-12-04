import type { NpcLookId } from '../../../world/content/npcLooks'
import type { Direction } from '../../../world/core/geometry'
import { ASSETS } from './assets'

// Персонажи: лист 4×7 кадров 16×16; столбец — направление, строки 0–3 — шаги.
export const npcLookSheets: Record<NpcLookId, { url: string; color: string }> = {
  ninjaBlue: { url: `${ASSETS}/characters/ninja_blue.png`, color: '#7fb3e6' },
  samuraiBlue: { url: `${ASSETS}/characters/samurai_blue.png`, color: '#4f7fc9' },
  samuraiGreen: { url: `${ASSETS}/characters/samurai_green.png`, color: '#7cb85a' },
}

export const DIRECTIONS: Direction[] = ['down', 'up', 'left', 'right']
const DIRECTION_COLUMN: Record<Direction, number> = { down: 0, up: 1, left: 2, right: 3 }

export const lookTexture = (look: NpcLookId) => `npc:${look}`
export const walkAnimation = (look: NpcLookId, dir: Direction) => `walk:${look}:${dir}`
export const idleFrame = (dir: Direction) => DIRECTION_COLUMN[dir]
export const walkFrames = (dir: Direction) => [0, 1, 2, 3].map((row) => row * 4 + DIRECTION_COLUMN[dir])
