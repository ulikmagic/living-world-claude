import type { NpcDef } from '../types/npc'

/** Борис — трактирщик, ленивый: больше всего любит отдых. Режима дня нет: спит, когда выбьется из сил. Живёт в общем доме, в таверне кроватей нет. */
export const boris: NpcDef = {
  id: 'boris',
  name: 'Борис',
  look: 'samuraiBlue',
  homeId: 'house',
  likes: { work: 0.7, rest: 1.0, walk: 0.35 },
  work: { place: 'tavern', hours: [12, 24] },
  restPlace: 'meadow',
  sleep: { window: null, urgeAt: 35, wakeAt: 70 },
  onFire: { mode: 'hide', place: 'tavern' },
}
