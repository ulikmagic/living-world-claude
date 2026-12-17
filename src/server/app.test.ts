import { describe, expect, it } from 'vitest'
import { village } from '../world/content/village'
import { createContext } from '../world/core/engine'
import { hydrate } from '../world/core/hydrate'
import type { WorldContent } from '../world/content/types/world'
import type { WorldState } from '../world/state/world'
import { createApp } from './app'
import { createLoop } from './loop'
import { openStorage } from './storage'

const ctx = createContext(village, 2)

function setup() {
  const loop = createLoop(hydrate(ctx, null), ctx, 1000)
  return { loop, app: createApp(village, loop, { tickMs: 1000 }) }
}

describe('API', () => {
  it('GET /api/health', async () => {
    const res = await setup().app.request('/api/health')
    expect(await res.json()).toEqual({ ok: true, tick: 0 })
  })

  it('GET /api/world отдаёт контент и состояние: 3 здания и 3 NPC', async () => {
    const res = await setup().app.request('/api/world')
    const body = (await res.json()) as { content: WorldContent; state: WorldState }
    expect(body.content.buildings.map((b) => b.name)).toEqual(['Дом', 'Пекарня', 'Таверна'])
    expect(Object.keys(body.state.npcs)).toEqual(['anna', 'boris', 'vera'])
  })

  it('GET /api/stream: сначала снимок, потом состояние на каждом такте', async () => {
    const { app, loop } = setup()
    const res = await app.request('/api/stream')
    expect(res.headers.get('content-type')).toContain('text/event-stream')

    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let text = ''
    const readUntil = async (needle: string) => {
      while (!text.includes(needle)) {
        const { value, done } = await reader.read()
        if (done) break
        text += decoder.decode(value)
      }
    }

    await readUntil('event: snapshot')
    loop.tick()
    await readUntil('event: state')
    expect(text).toContain('"tick":1')
    await reader.cancel()
  })
})

describe('POST /api/buildings/:id/fire', () => {
  const post = (app: ReturnType<typeof setup>['app'], id: string) => app.request(`/api/buildings/${id}/fire`, { method: 'POST' })

  it('202: загорелось, пожар виден в состоянии и в GET /api/world', async () => {
    const { app, loop } = setup()
    expect((await post(app, 'bakery')).status).toBe(202)
    expect(loop.state.fire).toMatchObject({ buildingId: 'bakery', noticedBy: [] })
    const body = (await (await app.request('/api/world')).json()) as { state: WorldState }
    expect(body.state.fire?.buildingId).toBe('bakery')
  })

  it('404: нет такого здания', async () => {
    const { app, loop } = setup()
    expect((await post(app, 'nowhere')).status).toBe(404)
    expect(loop.state.fire).toBeNull()
  })

  it('409: негорючее здание, уже горит, дымит', async () => {
    const { app, loop } = setup()
    expect((await post(app, 'tavern')).status).toBe(409)
    await post(app, 'bakery')
    expect((await post(app, 'bakery')).status).toBe(409)
    loop.apply({ ...loop.state, fire: { ...loop.state.fire!, left: 0 } })
    expect((await post(app, 'bakery')).status).toBe(409)
  })

  it('apply не уведомляет подписчиков: пожар уйдёт со следующим тактом', async () => {
    const { app, loop } = setup()
    let seen: WorldState | null = null
    loop.subscribe((s) => (seen = s))
    await post(app, 'bakery')
    expect(seen).toBeNull()
    loop.tick()
    expect((seen as WorldState | null)?.fire?.buildingId).toBe('bakery')
  })
})

describe('storage', () => {
  it('сохраняет и загружает снапшот', () => {
    const storage = openStorage(':memory:')
    expect(storage.load()).toBeNull()
    storage.save({ ...hydrate(ctx, null), tick: 42 })
    expect(storage.load()?.tick).toBe(42)
    storage.close()
  })

  it('пожар переживает сохранение', () => {
    const storage = openStorage(':memory:')
    const fire = { buildingId: 'bakery', left: 77, smokeLeft: 20, noticedBy: ['anna'], helpedBy: [] }
    storage.save({ ...hydrate(ctx, null), fire })
    expect(storage.load()?.fire).toEqual(fire)
    storage.close()
  })
})
