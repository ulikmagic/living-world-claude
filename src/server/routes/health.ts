import { Hono } from 'hono'
import type { WorldDeps } from '../deps'

/** GET /api/health — жив ли сервер и какой сейчас такт. */
export const healthRoute = (deps: WorldDeps) => new Hono().get('/health', (c) => c.json({ ok: true, tick: deps.world.state.tick }))
