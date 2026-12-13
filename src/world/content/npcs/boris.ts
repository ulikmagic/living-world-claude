import type { NpcDef } from '../types/npc'

/** Борис — трактирщик без режима дня: спит, когда выбьется из сил. Живёт в общем доме, в таверне кроватей нет. */
export const boris: NpcDef = {
  id: 'boris',
  name: 'Борис',
  look: 'samuraiBlue',
  homeId: 'house',
  route: [
    { place: 'meadow', wait: 15 },
    { place: 'bakery', wait: 10 },
    { place: 'tavern', wait: 40 },
    { place: 'frog', wait: 12 },
  ],
  sleep: { window: null, urgeAt: 20, wakeAt: 70 },
}
