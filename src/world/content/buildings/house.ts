import type { BuildingDef } from '../types/building'

/** Общий дом: два места на троих жителей — кому-то придётся ждать. */
export const house: BuildingDef = { id: 'house', type: 'house', name: 'Дом', pos: { x: 4, y: 4 }, beds: 2 }
