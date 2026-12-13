import { afterEach, describe, expect, it, vi } from 'vitest'
import { village } from '../../world/content/village'
import { createContext } from '../../world/core/engine'
import { hydrate } from '../../world/core/hydrate'
import { autosave } from './autosave'

const state = hydrate(createContext(village, 2), null)

describe('автосохранение', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('ошибка записи не выходит наружу, следующее автосохранение повторяет попытку', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const save = vi.fn().mockImplementationOnce(() => {
      throw new Error('database is locked')
    })
    const onTick = autosave({ save }, 20)

    expect(() => onTick({ ...state, tick: 20 })).not.toThrow()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('database is locked'))

    onTick({ ...state, tick: 21 })
    onTick({ ...state, tick: 40 })
    expect(save).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
