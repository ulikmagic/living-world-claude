import type { WorldContent } from './types/world'
import { buildings } from './buildings'
import { landmarks } from './map/landmarks'
import { ground, mapSize } from './map/layout'
import { props } from './map/props'
import { npcs } from './npcs'

/** Деревня в сборе. Сами данные лежат по одному файлу на жителя, здание и часть карты. */
export const village: WorldContent = { size: mapSize, ground, buildings, props, landmarks, npcs }
