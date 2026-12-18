import type { WorldContent } from '../world/content/types/world'
import type { Talker } from './llm/talker'
import type { WorldLoop } from './loop'
import type { RateLimiter } from './rateLimit'

/** Что нужно маршрутам API: контент, живой мир и длина такта. */
export type WorldDeps = {
  content: WorldContent
  world: Pick<WorldLoop, 'state' | 'subscribe' | 'apply'>
  tickMs: number
  /** Модель для разговоров; null — ключа нет, разговор даёт 503. */
  talker: Talker | null
  talkLimiter: RateLimiter
}

/** Полный снимок: клиенту нужна и длина такта, чтобы анимировать шаг ровно за такт. */
export const snapshotOf = (deps: WorldDeps) => ({ content: deps.content, state: deps.world.state, tickMs: deps.tickMs })
