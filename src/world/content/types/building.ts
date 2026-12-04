import type { Vec2 } from '../../core/geometry'
import type { BuildingTypeId } from '../buildingTypes'

export type BuildingDef = { id: string; type: BuildingTypeId; name: string; pos: Vec2 }
