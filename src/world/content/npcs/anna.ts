import type { NpcDef } from '../types/npc'

/** Анна — пекарь, жаворонок. Маршрут: wait в тактах. */
export const anna: NpcDef = {
  id: 'anna',
  name: 'Анна',
  look: 'ninjaBlue',
  homeId: 'house',
  route: [
    { place: 'bakery', wait: 40 },
    { place: 'frog', wait: 10 },
    { place: 'tavern', wait: 15 },
    { place: 'house', wait: 30 },
  ],
  sleep: { window: [22, 6], urgeAt: 40, wakeAt: 90 },
}
