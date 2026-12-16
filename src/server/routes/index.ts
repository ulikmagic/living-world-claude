import type { WorldDeps } from '../deps'
import { fireRoute } from './fire'
import { healthRoute } from './health'
import { streamRoute } from './stream'
import { worldRoute } from './world'

/** Все маршруты /api. Новый маршрут = файл рядом + строка здесь. */
export const routes = [healthRoute, worldRoute, streamRoute, fireRoute] satisfies ((deps: WorldDeps) => unknown)[]
