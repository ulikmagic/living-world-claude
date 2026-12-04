import { Hono } from 'hono'
import { snapshotOf } from '../deps'
import type { WorldDeps } from '../deps'

/** GET /api/world — контент и текущее состояние одним JSON (для отладки и curl). */
export const worldRoute = (deps: WorldDeps) => new Hono().get('/world', (c) => c.json(snapshotOf(deps)))
