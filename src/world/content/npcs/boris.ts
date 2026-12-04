import type { NpcDef } from '../types/npc'

/** Борис — трактирщик, живёт при таверне. */
export const boris: NpcDef = {
  id: 'boris',
  name: 'Борис',
  look: 'samuraiBlue',
  homeId: 'tavern',
  route: [
    { place: 'meadow', wait: 15 },
    { place: 'bakery', wait: 10 },
    { place: 'tavern', wait: 40 },
    { place: 'frog', wait: 12 },
  ],
}
