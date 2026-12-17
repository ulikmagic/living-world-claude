import type { NpcDef } from '../types/npc'

/** Вера — травница, любопытная: больше всего любит гулять. Сова: спит с ночи до позднего утра. */
export const vera: NpcDef = {
  id: 'vera',
  name: 'Вера',
  look: 'samuraiGreen',
  homeId: 'house',
  likes: { work: 0.5, rest: 0.3, walk: 1.0 },
  work: { place: 'meadow', hours: [12, 18] },
  restPlace: 'frog',
  sleep: { window: [3, 11], urgeAt: 35, wakeAt: 90 },
  onFire: { mode: 'watch', place: 'frog' },
}
