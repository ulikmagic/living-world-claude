import type { Vec2 } from '../../core/geometry'
import type { PropTypeId } from '../propTypes'

/** Земля под ногами. Здания и декор лежат поверх неё. */
export type Ground = 'grass' | 'path'

export type PropDef = { type: PropTypeId; pos: Vec2 }
export type LandmarkDef = { id: string; name: string; pos: Vec2 }
