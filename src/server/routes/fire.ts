import { Hono } from 'hono'
import { igniteFire } from '../../world/core/fire'
import type { WorldDeps } from '../deps'

/**
 * POST /api/buildings/:id/fire — игрок поджигает здание (без тела).
 * 202 — загорелось; 404 — нет такого здания; 409 — не горючее, или уже горит или дымит.
 * Первая команда игрока: мир меняет только сервер, клиент лишь просит.
 */
export const fireRoute = (deps: WorldDeps) =>
  new Hono().post('/buildings/:id/fire', (c) => {
    const result = igniteFire(deps.world.state, deps.content, c.req.param('id'))
    if (!result.ok) return c.json({ error: result.reason }, result.reason === 'unknown-building' ? 404 : 409)
    deps.world.apply(result.state)
    return c.json({ fire: result.state.fire }, 202)
  })
