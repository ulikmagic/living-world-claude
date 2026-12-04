import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { snapshotOf } from '../deps'
import type { WorldDeps } from '../deps'

/** GET /api/stream — SSE: при подключении полный снимок, затем состояние на каждом такте. */
export const streamRoute = (deps: WorldDeps) =>
  new Hono().get('/stream', (c) =>
    streamSSE(c, async (stream) => {
      // Записи идут строго по очереди, даже если такт пришёл, пока предыдущая ещё пишется.
      let queue = Promise.resolve()
      const send = (event: string, data: unknown) => {
        queue = queue.then(() => stream.writeSSE({ event, data: JSON.stringify(data) })).catch(() => {})
      }
      send('snapshot', snapshotOf(deps))
      const unsubscribe = deps.world.subscribe((state) => send('state', state))
      await new Promise<void>((resolve) =>
        stream.onAbort(() => {
          unsubscribe()
          resolve()
        }),
      )
    }),
  )
