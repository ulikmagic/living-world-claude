import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { village } from '../../world/content/village'
import { createContext } from '../../world/core/engine'
import { hydrate } from '../../world/core/hydrate'
import { openStorage } from './index'
import type { Storage } from './index'

const state = hydrate(createContext(village, 2), null)

describe('сбой сохранения', () => {
  let dir: string
  let storage: Storage

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'lw-'))
    storage = openStorage(join(dir, 'world.db'))
  })

  afterEach(() => {
    storage.close()
    rmSync(dir, { recursive: true, force: true })
  })

  it('занятая база: сохранение падает, а после освобождения снова работает', () => {
    const other = new DatabaseSync(join(dir, 'world.db'))
    other.exec('BEGIN IMMEDIATE')
    expect(() => storage.save(state)).toThrow(/locked/)
    other.exec('ROLLBACK')
    other.close()

    storage.save({ ...state, tick: 7 })
    expect(storage.load()!.tick).toBe(7)
  })

  it('ошибка посреди записи откатывает транзакцию целиком', () => {
    storage.save(state)
    // BigInt не сериализуется в JSON: запись падает уже после BEGIN и DELETE.
    const broken = { ...state, npcs: { anna: { ...state.npcs.anna!, routeIndex: 1n as unknown as number } } }
    expect(() => storage.save(broken)).toThrow(TypeError)
    expect(storage.load()).toEqual(state)

    storage.save({ ...state, tick: 7 })
    expect(storage.load()!.tick).toBe(7)
  })
})
