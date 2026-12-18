import { describe, expect, it } from 'vitest'
import { balance } from '../balance'
import { village } from '../content/village'
import type { NpcState } from '../state/npc'
import type { WorldState } from '../state/world'
import { createContext } from './engine'
import { hydrate } from './hydrate'
import { perceive } from './perception'
import { placePosition } from './places'

const ctx = createContext(village, 2)
const door = (id: string) => placePosition(village, id)!

function world(patch: (npcs: Record<string, NpcState>) => void, extra: Partial<WorldState> = {}): WorldState {
  const state = hydrate(ctx, null, 1)
  patch(state.npcs)
  return { ...state, ...extra }
}

describe('perceive', () => {
  it('нет такого жителя — null', () => {
    expect(perceive(hydrate(ctx, null, 1), village, 'nobody')).toBeNull()
  })

  it('время, место и самочувствие; в результате нет координат и чисел энергии', () => {
    const state = world((n) => {
      n.anna!.pos = door('bakery')
      n.anna!.energy = 25
      n.anna!.action = { type: 'activity', kind: 'work', place: 'bakery', target: door('bakery'), path: [], ticksLeft: 10, reason: 'character' }
    }, { minutes: 7 * 60 + 40 })
    const p = perceive(state, village, 'anna')!
    expect(p).toMatchObject({ hour: 7, minute: 40, self: { near: { id: 'bakery', here: true }, energy: 'tired' } })
    expect(p.self.action).toEqual({ type: 'activity', kind: 'work', going: false, place: 'bakery', reason: 'character' })
    const json = JSON.stringify(p)
    expect(json).not.toMatch(/"(x|y|pos|path|target|seed|tick|ticksLeft)"/)
    expect(json).not.toContain('25')
  })

  it('дальний житель не виден, близкий виден без причины действия', () => {
    const state = world((n) => {
      n.anna!.pos = door('bakery')
      n.boris!.pos = { x: door('bakery').x + balance.perception.seeRadius, y: door('bakery').y }
      n.vera!.pos = { x: door('bakery').x + balance.perception.seeRadius + 1, y: door('bakery').y }
      n.boris!.action = { type: 'activity', kind: 'rest', place: 'meadow', target: door('bakery'), path: [{ x: 1, y: 1 }], ticksLeft: 5, reason: 'tired' }
    })
    const p = perceive(state, village, 'anna')!
    expect(p.others.map((o) => o.id)).toEqual(['boris'])
    expect(p.others[0]!.action).toEqual({ type: 'activity', kind: 'rest', going: true, place: 'meadow' })
  })

  it('спящий в доме не виден, спящий на улице виден', () => {
    const state = world((n) => {
      n.anna!.pos = door('house')
      n.boris!.pos = door('house')
      n.boris!.action = { type: 'sleep', place: 'house' }
      n.vera!.pos = door('house')
      n.vera!.action = { type: 'sleep', place: null }
    })
    expect(perceive(state, village, 'anna')!.others.map((o) => o.id)).toEqual(['vera'])
  })

  it('пожар: рядом — виден, дым отличается от огня, далеко за радиусом — нет', () => {
    const fire = { buildingId: 'bakery', left: 10, smokeLeft: 5, noticedBy: [], helpedBy: [] }
    const near = world((n) => (n.anna!.pos = door('bakery')), { fire })
    expect(perceive(near, village, 'anna')!.fire).toEqual({ buildingId: 'bakery', burning: true })
    const smoke = world((n) => (n.anna!.pos = door('bakery')), { fire: { ...fire, left: 0 } })
    expect(perceive(smoke, village, 'anna')!.fire).toEqual({ buildingId: 'bakery', burning: false })
    const far = world((n) => (n.anna!.pos = { x: door('bakery').x + balance.fire.noticeRadius + 1, y: door('bakery').y }), { fire })
    expect(perceive(far, village, 'anna')!.fire).toBeNull()
    expect(perceive(world(() => {}), village, 'anna')!.fire).toBeNull()
  })
})
