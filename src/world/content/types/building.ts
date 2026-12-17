import type { Vec2 } from '../../core/geometry'
import type { BuildingTypeId } from '../buildingTypes'

/** `beds` — сколько жителей могут спать внутри; без поля спать в здании нельзя. `flammable` — здание можно поджечь. */
export type BuildingDef = { id: string; type: BuildingTypeId; name: string; pos: Vec2; beds?: number; flammable?: true }
