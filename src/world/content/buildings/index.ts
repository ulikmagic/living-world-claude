import type { BuildingDef } from '../types/building'
import { bakery } from './bakery'
import { house } from './house'
import { tavern } from './tavern'

/** Все здания деревни. Новое здание = файл рядом + строка здесь. */
export const buildings: BuildingDef[] = [house, bakery, tavern]
