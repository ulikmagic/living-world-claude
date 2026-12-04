import { Hono } from 'hono'
import type { WorldContent } from '../world/content/types/world'
import type { WorldDeps } from './deps'
import { routes } from './routes'

/** HTTP-приложение: только подключает маршруты из routes/. */
export function createApp(content: WorldContent, world: WorldDeps['world'], options: { tickMs: number }) {
  const deps: WorldDeps = { content, world, tickMs: options.tickMs }
  const app = new Hono()
  for (const route of routes) app.route('/api', route(deps))
  return app
}
