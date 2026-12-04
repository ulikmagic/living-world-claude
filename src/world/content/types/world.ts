import type { Size } from '../../core/geometry'
import type { BuildingDef } from './building'
import type { Ground, LandmarkDef, PropDef } from './map'
import type { NpcDef } from './npc'

/** Весь контент мира: описан в коде, версионируется git. */
export type WorldContent = {
  size: Size
  /** ground[y][x] */
  ground: Ground[][]
  buildings: BuildingDef[]
  props: PropDef[]
  landmarks: LandmarkDef[]
  npcs: NpcDef[]
}
