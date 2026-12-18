import { Hono } from 'hono'
import type { WorldContent } from '../world/content/types/world'
import type { WorldDeps } from './deps'
import { config } from './config'
import type { Talker } from './llm/talker'
import { createRateLimiter } from './rateLimit'
import { routes } from './routes'

/** HTTP-приложение: только подключает маршруты из routes/. */
export function createApp(content: WorldContent, world: WorldDeps['world'], options: { tickMs: number; talker?: Talker | null }) {
  const deps: WorldDeps = {
    content,
    world,
    tickMs: options.tickMs,
    talker: options.talker ?? null,
    talkLimiter: createRateLimiter(config.talk.perHour, 3_600_000),
  }
  const app = new Hono()
  for (const route of routes) app.route('/api', route(deps))
  return app
}
