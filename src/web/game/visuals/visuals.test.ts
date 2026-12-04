import { describe, expect, it } from 'vitest'
import { buildingTypes } from '../../../world/content/buildingTypes'
import type { BuildingTypeId } from '../../../world/content/buildingTypes'
import { propTypes } from '../../../world/content/propTypes'
import type { PropTypeId } from '../../../world/content/propTypes'
import { village } from '../../../world/content/village'
import { buildingSprites, describeAction, pathTiles, propSprites, walkFrames } from './index'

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
})
