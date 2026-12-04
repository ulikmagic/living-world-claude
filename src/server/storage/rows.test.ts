import { describe, expect, it } from 'vitest'
import { village } from '../../world/content/village'
import { createContext } from '../../world/core/engine'
import { hydrate } from '../../world/core/hydrate'
import { openStorage } from './index'
import { fromRows, toRows } from './rows'

const state = hydrate(createContext(village, 2), null)

describe('хранение по сущностям', () => {
  it('время мира — одна строка, каждый житель — своя', () => {
    expect(toRows(state).map((r) => `${r.kind}:${r.id}`)).toEqual(['world:clock', 'npc:anna', 'npc:boris', 'npc:vera'])
  })

  it('строки собираются обратно в тот же мир', () => {
    expect(fromRows(toRows(state))).toEqual(state)
  })

  it('удалённый житель не возвращается из базы', () => {
    const storage = openStorage(':memory:')
    storage.save(state)
    const { vera: _, ...rest } = state.npcs
    storage.save({ ...state, npcs: rest })
    expect(Object.keys(storage.load()!.npcs)).toEqual(['anna', 'boris'])
    storage.close()
  })
})
