import type { NpcDef } from '../types/npc'

/** Вера — травница, любит поляну. */
export const vera: NpcDef = {
  id: 'vera',
  name: 'Вера',
  look: 'samuraiGreen',
  homeId: 'house',
  route: [
    { place: 'frog', wait: 20 },
    { place: 'meadow', wait: 25 },
    { place: 'tavern', wait: 20 },
    { place: 'bakery', wait: 10 },
    { place: 'house', wait: 20 },
  ],
}
