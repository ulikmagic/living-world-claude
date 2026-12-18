import { describe, expect, it, vi } from 'vitest'
import { village } from '../../world/content/village'
import { createContext } from '../../world/core/engine'
import { hydrate } from '../../world/core/hydrate'
import { createApp } from '../app'
import { createFakeTalker, TalkFailed } from '../llm/talker'
import type { Talker, TalkRequest } from '../llm/talker'
import { createLoop } from '../loop'

const ctx = createContext(village, 2)
const origin = 'http://localhost:5173'
const ok = { text: 'ок', inputTokens: 1, outputTokens: 1, costUsd: 0 }

function setup(talker: Talker | null = createFakeTalker()) {
  const loop = createLoop(hydrate(ctx, null, 1), ctx, 1000)
  const app = createApp(village, loop, { tickMs: 1000, talker })
  const talk = (body: unknown, init: { id?: string; headers?: Record<string, string> } = {}) =>
    app.request(`/api/npcs/${init.id ?? 'anna'}/talk`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, ...init.headers },
      body: JSON.stringify(body),
    })
  return { loop, app, talk }
}
const code = async (res: Response) => ((await res.json()) as { error?: string }).error

describe('POST /api/npcs/:id/talk', () => {
  it('200: ответ модели; модель получает наблюдение «Сейчас», а не мир целиком', async () => {
    const seen: TalkRequest[] = []
    const { talk } = setup(createFakeTalker((r) => (seen.push(r), { ...ok, text: 'Хлеб не ждёт!' })))
    const res = await talk({ message: 'Привет', history: [{ role: 'user', text: 'Эй' }, { role: 'npc', text: 'Ну?' }] })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ reply: 'Хлеб не ждёт!' })
    expect(seen[0]).toMatchObject({ npcId: 'anna', message: 'Привет' })
    expect(seen[0]!.observation).toContain('Время: 7:')
    expect(seen[0]!.observation).not.toMatch(/energy|seed|"x"/)
  })

  it('не пишет текст разговора в лог, только токены и стоимость', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const { talk } = setup()
    await talk({ message: 'секретная фраза игрока' })
    const text = log.mock.calls.flat().join(' ')
    log.mockRestore()
    expect(text).toContain('токены')
    expect(text).not.toContain('секретная фраза')
  })

  it('400: пустое, длинное сообщение, длинная или кривая история', async () => {
    const { talk } = setup()
    const turn = (i: number) => ({ role: i % 2 === 0 ? 'user' : 'npc', text: 'м' })
    const cases = [
      { message: '   ' },
      { message: 'я'.repeat(301) },
      { message: 'ок', history: Array.from({ length: 7 }, (_, i) => turn(i)) },
      { message: 'ок', history: [{ role: 'user', text: 'я'.repeat(601) }, { role: 'npc', text: 'м' }] },
      { message: 'ок', history: [{ role: 'user', text: 'а' }, { role: 'user', text: 'б' }] },
      { message: 'ок', history: [{ role: 'user', text: 'а' }] },
      { message: 5 },
    ]
    for (const body of cases) expect(await code(await talk(body)), JSON.stringify(body).slice(0, 40)).toBe('invalid')
    expect((await talk({ message: 'я'.repeat(300), history: Array.from({ length: 6 }, (_, i) => turn(i)) })).status).toBe(200)
  })

  it('400: тело не JSON', async () => {
    const { app } = setup()
    const res = await app.request('/api/npcs/anna/talk', { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: '{' })
    expect(res.status).toBe(400)
  })

  it('403: чужой или отсутствующий Origin, не JSON', async () => {
    const { talk, app } = setup()
    expect((await talk({ message: 'х' }, { headers: { origin: 'http://evil.example' } })).status).toBe(403)
    const noOrigin = await app.request('/api/npcs/anna/talk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"message":"х"}' })
    expect(noOrigin.status).toBe(403)
    expect((await talk({ message: 'х' }, { headers: { 'content-type': 'text/plain' } })).status).toBe(403)
    expect((await talk({ message: 'х' }, { headers: { origin: 'http://127.0.0.1:5173' } })).status).toBe(200)
  })

  it('404: у Бориса и неизвестного жителя нет персоны', async () => {
    const { talk } = setup()
    expect(await code(await talk({ message: 'х' }, { id: 'boris' }))).toBe('not-talkable')
    expect((await talk({ message: 'х' }, { id: 'nobody' })).status).toBe(404)
  })

  it('409 asleep: Анна спит', async () => {
    const { talk, loop } = setup()
    loop.apply({ ...loop.state, npcs: { ...loop.state.npcs, anna: { ...loop.state.npcs.anna!, action: { type: 'sleep', place: 'house' } } } })
    const res = await talk({ message: 'х' })
    expect(res.status).toBe(409)
    expect(await code(res)).toBe('asleep')
  })

  it('409 busy: второй запрос во время первого; потом снова можно', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const { talk } = setup(createFakeTalker(async () => (await gate, ok)))
    const first = talk({ message: 'раз' })
    await new Promise((r) => setTimeout(r, 0))
    const second = await talk({ message: 'два' })
    expect(second.status).toBe(409)
    expect(await code(second)).toBe('busy')
    release()
    expect((await first).status).toBe(200)
    expect((await talk({ message: 'три' })).status).toBe(200)
  })

  it('502: ошибка модели, и занятость снимается', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    let fail = true
    const { talk } = setup(createFakeTalker(() => (fail ? Promise.reject(new TalkFailed('таймаут')) : ok)))
    const res = await talk({ message: 'х' })
    expect(res.status).toBe(502)
    expect(await code(res)).toBe('llm-failed')
    fail = false
    expect((await talk({ message: 'х' })).status).toBe(200)
    err.mockRestore()
  })

  it('429: 61-й запрос за час', async () => {
    const { talk } = setup()
    for (let i = 0; i < 60; i++) expect((await talk({ message: 'х' })).status).toBe(200)
    const res = await talk({ message: 'х' })
    expect(res.status).toBe(429)
    expect(await code(res)).toBe('limit')
  })

  it('503: ключа нет, мир при этом работает', async () => {
    const { talk, app } = setup(null)
    const res = await talk({ message: 'х' })
    expect(res.status).toBe(503)
    expect(await code(res)).toBe('llm-off')
    expect((await app.request('/api/health')).status).toBe(200)
  })

  it('медленная модель не останавливает такт', async () => {
    const { talk, loop } = setup(createFakeTalker(() => new Promise(() => {})))
    void talk({ message: 'х' })
    await new Promise((r) => setTimeout(r, 0))
    const before = loop.state.tick
    loop.tick()
    loop.tick()
    expect(loop.state.tick).toBe(before + 2)
  })
})
