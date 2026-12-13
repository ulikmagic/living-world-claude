import { describe, expect, it } from 'vitest'
import { buildingTypes } from '../../../world/content/buildingTypes'
import type { BuildingTypeId } from '../../../world/content/buildingTypes'
import { propTypes } from '../../../world/content/propTypes'
import type { PropTypeId } from '../../../world/content/propTypes'
import { village } from '../../../world/content/village'
import type { NpcState } from '../../../world/state/npc'
import { buildingSprites, describeAction, describeNpc, energyLabels, pathTiles, propSprites, walkFrames } from './index'

describe('visuals', () => {
  it('картинка каждого здания совпадает по размеру с его «следом» в ядре', () => {
    for (const [id, type] of Object.entries(buildingTypes)) {
      const { w, h } = buildingSprites[id as BuildingTypeId]
      expect({ w, h }, id).toEqual(type.size)
    }
  })

  it('картинка каждого декора совпадает по размеру с его «следом» в ядре', () => {
    for (const [id, type] of Object.entries(propTypes)) {
      const { w, h } = propSprites[id as PropTypeId]
      expect({ w, h }, id).toEqual(type.size)
    }
  })

  it('для каждой комбинации соседей есть тайл дорожки', () => {
    for (let mask = 0; mask < 16; mask++) expect(pathTiles[mask], `маска ${mask}`).toBeTypeOf('number')
  })

  it('ходьба вправо — четвёртый столбец листа', () => {
    expect(walkFrames('right')).toEqual([3, 7, 11, 15])
  })

  it('подписи действий', () => {
    expect(describeAction({ type: 'walkTo', place: 'bakery', path: [] }, village)).toBe('идёт → Пекарня')
    expect(describeAction(null, village)).toBe('думает, куда пойти')
  })

  it('подписи сна', () => {
    expect(describeAction({ type: 'sleep', place: 'house' }, village)).toBe('спит · Дом')
    expect(describeAction({ type: 'sleep', place: null }, village)).toBe('спит на улице')
    expect(describeAction({ type: 'walkTo', place: 'house', path: [], purpose: 'sleep' }, village)).toBe('идёт спать → Дом')
  })

  it('«дом был занят» дописывается к обычным занятиям, пока не прошла пауза', () => {
    const npc: NpcState = { pos: { x: 0, y: 0 }, facing: 'down', routeIndex: 0, action: { type: 'idle', ticksLeft: 3 }, energy: 15, sleepRetryAt: 130 }
    expect(describeNpc(npc, village, 100)).toBe('отдыхает, дом был занят')
    expect(describeNpc(npc, village, 130)).toBe('отдыхает')
    expect(describeNpc({ ...npc, action: { type: 'sleep', place: null } }, village, 100)).toBe('спит на улице')
  })

  it('у каждого уровня энергии есть подпись', () => {
    for (const level of ['fresh', 'normal', 'tired', 'exhausted'] as const) expect(energyLabels[level]).toBeTypeOf('string')
  })
})
