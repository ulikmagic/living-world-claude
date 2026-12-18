import { Hono } from 'hono'
import { perceive } from '../../world/core/perception'
import { config } from '../config'
import type { WorldDeps } from '../deps'
import { describeObservation } from '../llm/observation'
import { isTalkable } from '../llm/prompt'
import type { DialogTurn } from '../llm/prompt'

const { allowedOrigins, maxMessageChars, maxHistoryTurns, maxHistoryTurnChars } = config.talk

/** Тело запроса или null, если оно не по спецификации: сообщение 1–300 символов, история до 6 реплик, роли чередуются user/npc. */
function parseBody(body: unknown): { message: string; history: DialogTurn[] } | null {
  if (typeof body !== 'object' || body === null) return null
  const { message, history = [] } = body as { message?: unknown; history?: unknown }
  if (typeof message !== 'string' || message.trim() === '' || message.length > maxMessageChars) return null
  if (!Array.isArray(history) || history.length > maxHistoryTurns) return null
  const turns: DialogTurn[] = []
  for (const [i, turn] of history.entries()) {
    const t = turn as { role?: unknown; text?: unknown } | null
    const role = i % 2 === 0 ? 'user' : 'npc'
    if (!t || t.role !== role || typeof t.text !== 'string' || t.text.trim() === '' || t.text.length > maxHistoryTurnChars) return null
    turns.push({ role, text: t.text })
  }
  // Следующая реплика игрока должна продолжать пару «игрок — NPC».
  if (turns.length % 2 !== 0) return null
  return { message: message.trim(), history: turns }
}

/**
 * POST /api/npcs/:id/talk — игрок говорит с NPC, отвечает модель. Мир не меняется, сервер ничего не помнит:
 * историю присылает клиент. Ответы: 200, 400, 403, 404, 409 (asleep | busy), 429, 502, 503 (см. docs/specs/dialog-anna.md).
 * В лог идут токены и стоимость; текст разговора и ключ — никогда.
 */
export const talkRoute = (deps: WorldDeps) => {
  const inFlight = new Set<string>()
  let totalUsd = 0

  return new Hono().post('/npcs/:id/talk', async (c) => {
    const origin = c.req.header('origin')
    if (!origin || !allowedOrigins.includes(origin) || !c.req.header('content-type')?.startsWith('application/json')) {
      return c.json({ error: 'origin' }, 403)
    }
    const npcId = c.req.param('id')
    if (!isTalkable(npcId) || !deps.world.state.npcs[npcId]) return c.json({ error: 'not-talkable' }, 404)
    if (!deps.talker) return c.json({ error: 'llm-off' }, 503)
    const body = parseBody(await c.req.json().catch(() => null))
    if (!body) return c.json({ error: 'invalid' }, 400)

    // Снимок на момент запроса: пока модель думает, такт идёт дальше, ответ всё равно показывается.
    const state = deps.world.state
    if (state.npcs[npcId]!.action?.type === 'sleep') return c.json({ error: 'asleep' }, 409)
    if (inFlight.has(npcId)) return c.json({ error: 'busy' }, 409)
    inFlight.add(npcId)
    try {
      if (!deps.talkLimiter.tryTake()) return c.json({ error: 'limit' }, 429)
      const perception = perceive(state, deps.content, npcId)!
      const names = Object.fromEntries(deps.content.npcs.map((n) => [n.id, n.name]))
      const result = await deps.talker.talk({
        npcId,
        history: body.history,
        message: body.message,
        observation: describeObservation(perception, deps.content, names),
      })
      totalUsd += result.costUsd
      console.log(`[talk] ${npcId}: токены ${result.inputTokens}+${result.outputTokens}, $${result.costUsd.toFixed(6)}, за запуск $${totalUsd.toFixed(5)}`)
      return c.json({ reply: result.text })
    } catch (error) {
      console.error(`[talk] ${npcId}: ошибка модели (${error instanceof Error ? error.message : 'неизвестная'})`)
      return c.json({ error: 'llm-failed' }, 502)
    } finally {
      inFlight.delete(npcId)
    }
  })
}
