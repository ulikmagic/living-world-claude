import { describe, expect, it } from 'vitest'
import { village } from '../content/village'
import type { WorldContent } from '../content/types/world'
import { validateContent } from './validate'

describe('validateContent', () => {
  it('деревня валидна', () => {
    expect(validateContent(village)).toEqual([])
  })

  it('находит здание поверх другого', () => {
    const broken: WorldContent = {
      ...village,
      buildings: [...village.buildings, { id: 'forge', type: 'house', name: 'Кузница', pos: { x: 5, y: 5 } }],
    }
    expect(validateContent(broken).some((e) => e.includes('пересекается'))).toBe(true)
  })

  it('находит здание на дорожке и за картой', () => {
    const broken: WorldContent = {
      ...village,
      buildings: [
        ...village.buildings,
        { id: 'onRoad', type: 'house', name: 'На дороге', pos: { x: 12, y: 6 } },
        { id: 'outside', type: 'house', name: 'За картой', pos: { x: 28, y: 18 } },
      ],
    }
    const errors = validateContent(broken)
    expect(errors.some((e) => e.includes('на дорожке'))).toBe(true)
    expect(errors.some((e) => e.includes('выходит за карту'))).toBe(true)
  })

  it('находит неизвестное место в маршруте', () => {
    const [first, ...others] = village.npcs
    const broken: WorldContent = {
      ...village,
      npcs: [{ ...first!, route: [{ place: 'nowhere', wait: 1 }] }, ...others],
    }
    expect(validateContent(broken).some((e) => e.includes('nowhere'))).toBe(true)
  })
})
