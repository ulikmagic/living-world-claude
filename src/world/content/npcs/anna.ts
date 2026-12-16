import type { NpcDef } from '../types/npc'

/** Анна — пекарь, жаворонок: дисциплинированная, больше всего любит работу. */
export const anna: NpcDef = {
  id: 'anna',
  name: 'Анна',
  look: 'ninjaBlue',
  homeId: 'house',
  likes: { work: 1.0, rest: 0.35, walk: 0.3 },
  work: { place: 'bakery', hours: [6, 14] },
  restPlace: 'house',
  sleep: { window: [22, 6], urgeAt: 40, wakeAt: 90 },
  onFire: { mode: 'fight' },
}
