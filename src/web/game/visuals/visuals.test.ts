import { describe, expect, it } from 'vitest'
import { buildingTypes } from '../../../world/content/buildingTypes'
import type { BuildingTypeId } from '../../../world/content/buildingTypes'
import { propTypes } from '../../../world/content/propTypes'
import type { PropTypeId } from '../../../world/content/propTypes'
import { village } from '../../../world/content/village'
import type { NpcState } from '../../../world/state/npc'
import { buildingSprites, describeAction, describeFire, describeNpc, energyLabels, npcBadge, pathTiles, propSprites, walkFrames } from './index'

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

  it('подписи занятий: что, где и почему', () => {
    const act = (kind: 'work' | 'rest' | 'walk', place: string | null, path: { x: number; y: number }[], reason: 'whim' | 'tired' | 'bored' | 'character') =>
      describeAction({ type: 'activity', kind, place, target: { x: 0, y: 0 }, path, ticksLeft: 5, reason }, village)
    expect(act('work', 'bakery', [{ x: 1, y: 1 }], 'character')).toBe('идёт работать → Пекарня (по характеру)')
    expect(act('work', 'bakery', [], 'character')).toBe('работает · Пекарня (по характеру)')
    expect(act('rest', 'house', [], 'tired')).toBe('отдыхает · Дом (усталость)')
    expect(act('walk', null, [], 'bored')).toBe('гуляет (надоело прежнее)')
    expect(act('walk', null, [{ x: 1, y: 1 }], 'whim')).toBe('идёт гулять (просто захотелось)')
  })

  it('подписи сна', () => {
    expect(describeAction({ type: 'sleep', place: 'house' }, village)).toBe('спит · Дом')
    expect(describeAction({ type: 'sleep', place: null }, village)).toBe('спит на улице')
    expect(describeAction({ type: 'walkTo', place: 'house', path: [], purpose: 'sleep' }, village)).toBe('идёт спать → Дом')
  })

  it('«дом был занят» дописывается к обычным занятиям, пока не прошла пауза', () => {
    const npc: NpcState = { pos: { x: 0, y: 0 }, facing: 'down', lastActivity: null, lastActivityStreak: 0, action: { type: 'idle', ticksLeft: 3 }, energy: 15, sleepRetryAt: 130 }
    expect(describeNpc(npc, village, 100)).toBe('ждёт, дом был занят')
    expect(describeNpc(npc, village, 130)).toBe('ждёт')
    expect(describeNpc({ ...npc, action: { type: 'sleep', place: null } }, village, 100)).toBe('спит на улице')
  })

  it('подписи реакции на пожар: в пути и на месте', () => {
    const walk = (place: string, purpose: 'fight' | 'hide' | 'watch') => describeAction({ type: 'walkTo', place, path: [], purpose }, village)
    expect(walk('bakery', 'fight')).toBe('бежит тушить → Пекарня')
    expect(walk('tavern', 'hide')).toBe('убегает от пожара → Таверна')
    expect(walk('frog', 'watch')).toBe('идёт смотреть на пожар → Лягушачий камень')
    expect(describeAction({ type: 'reactToFire', mode: 'fight' }, village)).toBe('тушит пожар')
    expect(describeAction({ type: 'reactToFire', mode: 'hide' }, village)).toBe('прячется от пожара')
    expect(describeAction({ type: 'reactToFire', mode: 'watch' }, village)).toBe('смотрит на пожар')
  })

  it('значок над головой: сон на улице и реакция на пожар (в пути тот же)', () => {
    expect(npcBadge({ type: 'sleep', place: null })).toBe('💤')
    expect(npcBadge({ type: 'sleep', place: 'house' })).toBeNull()
    expect(npcBadge({ type: 'reactToFire', mode: 'fight' })).toBe('💦')
    expect(npcBadge({ type: 'walkTo', place: 'tavern', path: [], purpose: 'hide' })).toBe('😱')
    expect(npcBadge({ type: 'reactToFire', mode: 'watch' })).toBe('👀')
    expect(npcBadge({ type: 'walkTo', place: 'house', path: [], purpose: 'sleep' })).toBeNull()
    expect(npcBadge(null)).toBeNull()
  })

  it('во время реакции «дом был занят» не пишем', () => {
    const npc: NpcState = { pos: { x: 0, y: 0 }, facing: 'down', lastActivity: null, lastActivityStreak: 0, action: { type: 'reactToFire', mode: 'watch' }, energy: 50, sleepRetryAt: 130 }
    expect(describeNpc(npc, village, 100)).toBe('смотрит на пожар')
    expect(describeNpc({ ...npc, action: { type: 'walkTo', place: 'frog', path: [], purpose: 'watch' } }, village, 100)).toBe('идёт смотреть на пожар → Лягушачий камень')
  })

  it('итог пожара в HUD', () => {
    const base = { buildingId: 'bakery', left: 0, smokeLeft: 5, noticedBy: ['anna'], helpedBy: ['anna'] }
    expect(describeFire({ ...base, left: 50 }, village)).toBe('горит')
    expect(describeFire(base, village)).toBe('потушен, помогла: Анна')
    expect(describeFire({ ...base, helpedBy: [] }, village)).toBe('догорел сам')
    expect(describeFire({ ...base, helpedBy: [], noticedBy: [] }, village)).toBe('догорел сам, никто не заметил')
  })

  it('у каждого уровня энергии есть подпись', () => {
    for (const level of ['fresh', 'normal', 'tired', 'exhausted'] as const) expect(energyLabels[level]).toBeTypeOf('string')
  })
})
