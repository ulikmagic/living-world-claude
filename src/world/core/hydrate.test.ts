import { describe, expect, it } from 'vitest'
import { balance } from '../balance'
import { village } from '../content/village'
import type { NpcState } from '../state/npc'
import { createContext, step } from './engine'
import { hydrate } from './hydrate'
import type { WorldContent } from '../content/types/world'
import type { WorldState } from '../state/world'
import { SCHEMA_VERSION } from '../state/world'
import { placePosition } from './places'
import { START_MINUTES } from './time'

const ctx = createContext(village, 2)

function advanced(ticks: number): WorldState {
  let state = hydrate(ctx, null)
  for (let i = 0; i < ticks; i++) state = step(state, ctx)
  return state
}

describe('hydrate', () => {
  it('без сохранения — новый мир, NPC у дверей своих домов', () => {
    const state = hydrate(ctx, null)
    expect(state).toMatchObject({ schemaVersion: SCHEMA_VERSION, tick: 0, minutes: START_MINUTES })
    for (const def of village.npcs) {
      expect(state.npcs[def.id]!.pos).toEqual(placePosition(village, def.homeId))
    }
  })

  it('сохраняет время и позиции', () => {
    const saved = advanced(37)
    const state = hydrate(ctx, saved)
    expect(state.tick).toBe(37)
    expect(state.minutes).toBe(saved.minutes)
    expect(state.npcs.anna!.pos).toEqual(saved.npcs.anna!.pos)
  })

  it('сбрасывает только walkTo: ожидание и сон переживают перезапуск', () => {
    const saved = advanced(5)
    saved.npcs.anna!.action = { type: 'walkTo', place: 'bakery', path: [{ x: 1, y: 1 }] }
    saved.npcs.boris!.action = { type: 'idle', ticksLeft: 7 }
    saved.npcs.vera!.action = { type: 'sleep', place: 'house' }
    const state = hydrate(ctx, saved)
    expect(state.npcs.anna!.action).toBeNull()
    expect(state.npcs.boris!.action).toEqual({ type: 'idle', ticksLeft: 7 })
    expect(state.npcs.vera!.action).toEqual({ type: 'sleep', place: 'house' })
  })

  it('занятие в пути: та же цель и причина, путь перестроен; на месте остаётся как есть', () => {
    const saved = advanced(5)
    const target = placePosition(village, 'bakery')!
    const pos = { ...saved.npcs.anna!.pos }
    saved.npcs.anna!.action = { type: 'activity', kind: 'work', place: 'bakery', target, path: [{ x: 99, y: 99 }], ticksLeft: 33, reason: 'bored' }
    saved.npcs.boris!.action = { type: 'activity', kind: 'rest', place: 'meadow', target: placePosition(village, 'meadow')!, path: [], ticksLeft: 7, reason: 'tired' }
    const state = hydrate(ctx, saved)
    const anna = state.npcs.anna!.action
    expect(anna).toMatchObject({ type: 'activity', kind: 'work', target, ticksLeft: 33, reason: 'bored' })
    expect(anna?.type === 'activity' && anna.path.at(-1)).toEqual(target)
    expect(state.npcs.anna!.pos).toEqual(pos)
    expect(state.npcs.boris!.action).toMatchObject({ kind: 'rest', ticksLeft: 7, reason: 'tired', path: [] })
  })

  it('занятие с недостижимой целью сбрасывается', () => {
    const saved = advanced(5)
    const inside = village.buildings.find((b) => b.id === 'house')!.pos // тайл под зданием непроходим
    saved.npcs.anna!.action = { type: 'activity', kind: 'walk', place: null, target: inside, path: [{ x: 1, y: 1 }], ticksLeft: 5, reason: 'whim' }
    expect(hydrate(ctx, saved).npcs.anna!.action).toBeNull()
  })

  it('зерно: новый мир берёт переданное, сохранённый — своё, старое сохранение без зерна — 0', () => {
    expect(hydrate(ctx, null, 42).seed).toBe(42)
    expect(hydrate(ctx, null).seed).toBe(0)
    const saved = advanced(5)
    saved.seed = 7
    expect(hydrate(ctx, saved, 42).seed).toBe(7)
    delete (saved as Partial<WorldState>).seed
    expect(hydrate(ctx, saved, 42).seed).toBe(0)
  })

  it('старое сохранение с routeIndex и без lastActivity загружается', () => {
    const saved = advanced(37)
    for (const npc of Object.values(saved.npcs)) {
      ;(npc as unknown as { routeIndex: number }).routeIndex = 2
      delete (npc as Partial<NpcState>).lastActivity
    }
    const state = hydrate(ctx, saved)
    for (const npc of Object.values(state.npcs)) {
      expect(npc.lastActivity).toBeNull()
      expect('routeIndex' in npc).toBe(false)
    }
  })

  it('сон на улице переживает перезапуск', () => {
    const saved = advanced(5)
    saved.npcs.anna!.action = { type: 'sleep', place: null }
    expect(hydrate(ctx, saved).npcs.anna!.action).toEqual({ type: 'sleep', place: null })
  })

  it('старое сохранение без энергии: энергия по умолчанию, мир не сбрасывается', () => {
    const saved = advanced(37)
    for (const npc of Object.values(saved.npcs)) {
      delete (npc as Partial<NpcState>).energy
      delete (npc as Partial<NpcState>).sleepRetryAt
    }
    const state = hydrate(ctx, saved)
    expect(state.tick).toBe(37)
    for (const npc of Object.values(state.npcs)) {
      expect(npc.energy).toBe(balance.sleep.startEnergy)
      expect(npc.sleepRetryAt).toBe(0)
    }
  })

  it('энергия и повтор попытки сохраняются, а энергия вне 0–100 возвращается в границы', () => {
    const saved = advanced(5)
    saved.npcs.anna!.energy = 33.5
    saved.npcs.anna!.sleepRetryAt = 99
    saved.npcs.boris!.energy = 140
    saved.npcs.vera!.energy = -5
    const state = hydrate(ctx, saved)
    expect(state.npcs.anna).toMatchObject({ energy: 33.5, sleepRetryAt: 99 })
    expect(state.npcs.boris!.energy).toBe(100)
    expect(state.npcs.vera!.energy).toBe(0)
  })

  it('спящих больше, чем мест: лишние по порядку жителей просыпаются', () => {
    const saved = advanced(5)
    for (const npc of Object.values(saved.npcs)) npc.action = { type: 'sleep', place: 'house' }
    const state = hydrate(ctx, saved)
    expect(state.npcs.anna!.action).toEqual({ type: 'sleep', place: 'house' })
    expect(state.npcs.boris!.action).toEqual({ type: 'sleep', place: 'house' })
    expect(state.npcs.vera!.action).toBeNull()
  })

  it('сон в здании без мест или в несуществующем отменяется', () => {
    const saved = advanced(5)
    saved.npcs.anna!.action = { type: 'sleep', place: 'bakery' }
    saved.npcs.boris!.action = { type: 'sleep', place: 'nowhere' }
    const state = hydrate(ctx, saved)
    expect(state.npcs.anna!.action).toBeNull()
    expect(state.npcs.boris!.action).toBeNull()
  })

  describe('пожар', () => {
    const fire = (left: number, extra = {}) => ({ buildingId: 'bakery', left, smokeLeft: balance.fire.smokeTicks, noticedBy: ['anna', 'boris'], helpedBy: ['anna'], ...extra })

    it('сохранение без поля fire: пожара нет, мир не сбрасывается', () => {
      const saved = advanced(37)
      delete (saved as Partial<WorldState>).fire
      const state = hydrate(ctx, saved)
      expect(state.fire).toBeNull()
      expect(state.tick).toBe(37)
    })

    it('перезапуск посреди огня: пожар цел, идущие перепланируются, стоящие продолжают реакцию', () => {
      const saved = advanced(5)
      saved.fire = fire(90)
      saved.npcs.anna!.action = { type: 'reactToFire', mode: 'fight' }
      saved.npcs.boris!.action = { type: 'walkTo', place: 'tavern', path: [{ x: 1, y: 1 }], purpose: 'hide' }
      const state = hydrate(ctx, saved)
      expect(state.fire).toEqual(fire(90))
      expect(state.npcs.anna!.action).toEqual({ type: 'reactToFire', mode: 'fight' })
      expect(state.npcs.boris!.action).toBeNull()
    })

    it('перезапуск посреди дыма: дым остаётся', () => {
      const saved = advanced(5)
      saved.fire = fire(0, { smokeLeft: 7 })
      expect(hydrate(ctx, saved).fire).toEqual(fire(0, { smokeLeft: 7 }))
    })

    it('пожар в удалённом здании отброшен', () => {
      const saved = advanced(5)
      saved.fire = fire(90, { buildingId: 'forge' })
      expect(hydrate(ctx, saved).fire).toBeNull()
    })

    it('реакция без огня сброшена (и в дыму, и вовсе без пожара)', () => {
      const saved = advanced(5)
      saved.npcs.anna!.action = { type: 'reactToFire', mode: 'fight' }
      saved.npcs.vera!.action = { type: 'reactToFire', mode: 'watch' }
      saved.fire = fire(0)
      expect(hydrate(ctx, saved).npcs.anna!.action).toBeNull()
      saved.fire = null
      expect(hydrate(ctx, saved).npcs.vera!.action).toBeNull()
    })
  })

  it('новый NPC из контента появляется, удалённый — исчезает', () => {
    const saved = advanced(5)
    const content: WorldContent = {
      ...village,
      npcs: [...village.npcs.filter((n) => n.id !== 'boris'), { id: 'gleb', name: 'Глеб', look: 'samuraiBlue', homeId: 'bakery', likes: { work: 1, rest: 1, walk: 1 }, work: { place: 'frog', hours: [8, 12] }, restPlace: 'frog', sleep: { window: null, urgeAt: 20, wakeAt: 70 }, onFire: { mode: 'watch', place: 'frog' } }],
    }
    const state = hydrate(createContext(content, 2), saved)
    expect(state.npcs.boris).toBeUndefined()
    expect(state.npcs.gleb!.pos).toEqual(placePosition(content, 'bakery'))
  })

  it('NPC на тайле, который заняло новое здание, возвращается домой', () => {
    const saved = advanced(5)
    saved.npcs.vera!.pos = { x: 1, y: 14 }
    const content: WorldContent = {
      ...village,
      buildings: [...village.buildings, { id: 'forge', type: 'house', name: 'Кузница', pos: { x: 0, y: 13 } }],
    }
    const state = hydrate(createContext(content, 2), saved)
    expect(state.npcs.vera!.pos).toEqual(placePosition(content, 'house'))
  })

  it('другая версия схемы — мир с нуля', () => {
    const saved = { ...advanced(20), schemaVersion: SCHEMA_VERSION + 1 }
    expect(hydrate(ctx, saved).tick).toBe(0)
  })
})
