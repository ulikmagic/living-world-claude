import type { WorldDeps } from '../deps'
import { fireRoute } from './fire'
import { healthRoute } from './health'
import { streamRoute } from './stream'
import { talkRoute } from './talk'
import { worldRoute } from './world'

/** Все маршруты /api. Новый маршрут = файл рядом + строка здесь. */
export const routes = [healthRoute, worldRoute, streamRoute, fireRoute, talkRoute] satisfies ((deps: WorldDeps) => unknown)[]
