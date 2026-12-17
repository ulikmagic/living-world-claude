import type { WorldContent } from '../world/content/types/world'
import type { WorldLoop } from './loop'

/** Что нужно маршрутам API: контент, живой мир и длина такта. */
export type WorldDeps = {
  content: WorldContent
  world: Pick<WorldLoop, 'state' | 'subscribe' | 'apply'>
  tickMs: number
}

/** Полный снимок: клиенту нужна и длина такта, чтобы анимировать шаг ровно за такт. */
export const snapshotOf = (deps: WorldDeps) => ({ content: deps.content, state: deps.world.state, tickMs: deps.tickMs })
