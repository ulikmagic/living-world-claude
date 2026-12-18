import { describe, expect, it } from 'vitest'
import { village } from '../../world/content/village'
import { createContext } from '../../world/core/engine'
import { hydrate } from '../../world/core/hydrate'
import { perceive } from '../../world/core/perception'
import { placePosition } from '../../world/core/places'
import { describeObservation } from './observation'
import { buildMessages } from './prompt'

const ctx = createContext(village, 2)
const names = { anna: 'Анна', boris: 'Борис', vera: 'Вера' }

describe('describeObservation', () => {
  it('первое лицо: время, занятие с причиной, место, самочувствие, видимые жители, пожар', () => {
    const state = hydrate(ctx, null, 1)
    const door = placePosition(village, 'bakery')!
    state.minutes = 7 * 60 + 40
    state.npcs.anna!.pos = door
    state.npcs.anna!.energy = 25
    state.npcs.anna!.action = { type: 'activity', kind: 'work', place: 'bakery', target: door, path: [], ticksLeft: 5, reason: 'character' }
    state.npcs.boris!.pos = { x: door.x + 2, y: door.y }
    state.npcs.boris!.action = { type: 'walkTo', place: 'tavern', path: [] }
    state.fire = { buildingId: 'bakery', left: 50, smokeLeft: 20, noticedBy: [], helpedBy: [] }
    const text = describeObservation(perceive(state, village, 'anna')!, village, names)
    expect(text).toContain('Время: 7:40, утро.')
    expect(text).toContain('Ты работаешь — «Пекарня» (причина: так тебе по характеру).')
    expect(text).toContain('Самочувствие: уставшая.')
    expect(text).toContain('Борис: идёт — «Таверна»')
    expect(text).toContain('Пожар: горит «Пекарня».')
    expect(text).not.toContain('Вера')
    expect(text).not.toMatch(/\d+,\s*\d+|25/)
  })
})

describe('buildMessages', () => {
  it('наблюдение — последнее сообщение роли system, после слов игрока', () => {
    const m = buildMessages([{ role: 'user', text: 'а' }, { role: 'npc', text: 'б' }], 'в', 'Время: 7:00')
    expect(m.map((x) => x.role)).toEqual(['user', 'assistant', 'user', 'system'])
    expect(m.at(-1)).toEqual({ role: 'system', content: 'Сейчас:\nВремя: 7:00' })
  })
})
