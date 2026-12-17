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

  it('находит неизвестное место работы и отдыха', () => {
    const [first, ...others] = village.npcs
    const brokenWork: WorldContent = { ...village, npcs: [{ ...first!, work: { place: 'nowhere', hours: [8, 12] } }, ...others] }
    expect(validateContent(brokenWork).some((e) => e.includes('nowhere'))).toBe(true)
    const brokenRest: WorldContent = { ...village, npcs: [{ ...first!, restPlace: 'nowhere' }, ...others] }
    expect(validateContent(brokenRest).some((e) => e.includes('nowhere'))).toBe(true)
  })

  it('находит неверные часы работы и склонности', () => {
    const [first, ...others] = village.npcs
    const content = (patch: Partial<typeof first>): WorldContent => ({ ...village, npcs: [{ ...first!, ...patch }, ...others] })
    expect(validateContent(content({ work: { place: 'bakery', hours: [8, 25] } })).some((e) => e.includes('рабочие часы'))).toBe(true)
    expect(validateContent(content({ work: { place: 'bakery', hours: [12, 8] } })).some((e) => e.includes('рабочие часы'))).toBe(true)
    expect(validateContent(content({ likes: { work: 0, rest: 0, walk: 0 } })).some((e) => e.includes('склонности'))).toBe(true)
    expect(validateContent(content({ likes: { work: -1, rest: 1, walk: 1 } })).some((e) => e.includes('склонности'))).toBe(true)
  })

  it('находит дом без кроватей', () => {
    const [first, ...others] = village.npcs
    const broken: WorldContent = { ...village, npcs: [{ ...first!, homeId: 'tavern' }, ...others] }
    expect(validateContent(broken).some((e) => e.includes('кроватями'))).toBe(true)
  })

  it('находит неверные пороги и часы окна сна', () => {
    const [first, second, ...others] = village.npcs
    const broken: WorldContent = {
      ...village,
      npcs: [
        { ...first!, sleep: { window: [22, 6], urgeAt: 90, wakeAt: 40 } },
        { ...second!, sleep: { window: [22, 24], urgeAt: 20, wakeAt: 101 } },
        ...others,
      ],
    }
    const errors = validateContent(broken)
    expect(errors.filter((e) => e.includes('critical < urgeAt < wakeAt'))).toHaveLength(2)
    expect(errors.some((e) => e.includes('0–23'))).toBe(true)
  })
})
