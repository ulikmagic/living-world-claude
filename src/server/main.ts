import { serve } from '@hono/node-server'
import { village } from '../world/content/village'
import { createContext } from '../world/core/engine'
import { hydrate } from '../world/core/hydrate'
import { validateContent } from '../world/core/validate'
import { createApp } from './app'
import { createClaudeTalker } from './llm/talker'
import { config } from './config'
import { createLoop } from './loop'
import { openStorage } from './storage'
import { autosave, trySave } from './storage/autosave'

const errors = validateContent(village)
if (errors.length > 0) {
  console.error(`Контент мира невалиден:\n- ${errors.join('\n- ')}`)
  process.exit(1)
}

const ctx = createContext(village, config.minutesPerTick)
const storage = openStorage(config.dbPath)
const loop = createLoop(hydrate(ctx, storage.load(), Math.floor(Math.random() * 2 ** 32)), ctx, config.tickMs)
loop.subscribe(autosave(storage, config.autosaveEveryTicks))
loop.start()

const talker = process.env.ANTHROPIC_API_KEY ? createClaudeTalker() : null
if (!talker) console.warn('ANTHROPIC_API_KEY не задан: мир работает, разговоры с NPC отключены')

const server = serve(
  { fetch: createApp(village, loop, { tickMs: config.tickMs, talker }).fetch, hostname: config.host, port: config.port },
  (info) => console.log(`Living World API: http://${config.host}:${info.port} (такт ${loop.state.tick})`),
)

function shutdown() {
  loop.stop()
  if (trySave(storage, loop.state)) console.log(`Мир сохранён на такте ${loop.state.tick}`)
  storage.close()
  server.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
