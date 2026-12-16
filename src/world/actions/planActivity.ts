import { balance } from '../balance'
import type { ActivityKind, NpcDef } from '../content/types/npc'
import { chance } from '../core/chance'
import type { Vec2 } from '../core/geometry'
import { findPath } from '../core/map/pathfinding'
import { placeAt, placePosition } from '../core/places'
import { clockOf } from '../core/time'
import type { TickContext } from '../core/tick'
import type { NpcState } from '../state/npc'
import type { WorldState } from '../state/world'
import type { NpcAction } from './index'
import type { ActivityAction, ActivityReason } from './activity'

const KINDS: ActivityKind[] = ['work', 'rest', 'walk']
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))

/** Очки занятия: склонность × кривая энергии (работа вне своих часов недоступна: 0). Штраф за повтор считает вызывающий. */
function baseScore(kind: ActivityKind, def: NpcDef, energy: number, minutes: number): number {
  const a = balance.activity
  if (kind === 'work') {
    const { hour, minute } = clockOf(minutes)
    const now = hour + minute / 60
    const [from, to] = def.work.hours
    if (now < from || now >= to) return 0
    return def.likes.work * clamp((energy - a.workCurve.from) / a.workCurve.span, a.workCurve.min, 1)
  }
  if (kind === 'rest') return def.likes.rest * (a.restCurve.base + a.restCurve.slope * (1 - energy / 100))
  return def.likes.walk * (a.walkCurve.base + a.walkCurve.slope * (energy / 100))
}

/** Причина по первому подходящему правилу: отдых при энергии < 60 (tired ниже уровня «нормальный», иначе unwind) → whim → bored → character. */
function reasonOf(kind: ActivityKind, scores: Record<ActivityKind, number>, raw: Record<ActivityKind, number>, last: ActivityKind | null, energy: number): ActivityReason {
  const a = balance.activity
  if (kind === 'rest' && energy < a.tiredBelow) return energy < balance.sleep.levels.normal ? 'tired' : 'unwind'
  if (scores[kind] < a.whimBelow * Math.max(...KINDS.map((k) => scores[k]))) return 'whim'
  if (last !== null && last !== kind && raw[last] > scores[kind]) return 'bored'
  return 'character'
}

/** Цель прогулки: случайный проходимый тайл рядом, до которого есть путь; иначе случайное место из контента, кроме текущего. */
function walkTarget(state: WorldState, def: NpcDef, npc: NpcState, ctx: TickContext): { place: string | null; target: Vec2; path: Vec2[] } | null {
  const a = balance.activity
  const side = 2 * a.walkRadius + 1
  for (let k = 0; k < a.walkAttempts; k++) {
    const index = Math.floor(chance(state, def.id, `target:${k}`) * side * side)
    const dx = (index % side) - a.walkRadius
    const dy = Math.floor(index / side) - a.walkRadius
    if (Math.abs(dx) + Math.abs(dy) < a.walkMinDistance) continue
    const target = { x: npc.pos.x + dx, y: npc.pos.y + dy }
    const path = findPath(ctx.grid, npc.pos, target)
    if (path) return { place: null, target, path }
  }
  const here = placeAt(ctx.content, npc.pos)
  const places = [...ctx.content.buildings.map((b) => b.id), ...ctx.content.landmarks.map((l) => l.id)].filter((id) => id !== here)
  const place = places[Math.floor(chance(state, def.id, 'target:place') * places.length)]
  const target = place ? placePosition(ctx.content, place) : null
  const path = target && findPath(ctx.grid, npc.pos, target)
  return target && path ? { place: place!, target, path } : null
}

/**
 * Решение для свободного жителя: выбирает занятие рулеткой по очкам, разыгрывает цель и длительность.
 * Побочный эффект один: ставит `npc.lastActivity`. Если до цели не дойти — короткое ожидание, прошлое занятие не меняется.
 * Это последнее звено: обязательные реакции (измотан, пожар, сон) решаются раньше и случайности не знают.
 */
export function planActivity(state: WorldState, def: NpcDef, npc: NpcState, ctx: TickContext): NpcAction {
  const a = balance.activity
  const wait: NpcAction = { type: 'idle', ticksLeft: balance.routine.idleWhenUnreachable }
  const raw = Object.fromEntries(KINDS.map((k) => [k, baseScore(k, def, npc.energy, state.minutes)])) as Record<ActivityKind, number>
  const scores = Object.fromEntries(KINDS.map((k) => [k, k === npc.lastActivity ? raw[k] * a.repeatFactor ** Math.max(1, npc.lastActivityStreak) : raw[k]])) as Record<ActivityKind, number>
  const total = KINDS.reduce((sum, k) => sum + scores[k], 0)
  if (total <= 0) return wait

  let roll = chance(state, def.id, 'choice') * total
  const kind = KINDS.find((k) => (roll -= scores[k]) < 0) ?? 'walk'

  let go: { place: string | null; target: Vec2; path: Vec2[] } | null
  if (kind === 'walk') go = walkTarget(state, def, npc, ctx)
  else {
    const place = kind === 'work' ? def.work.place : def.restPlace
    const target = placePosition(ctx.content, place)
    const path = target && findPath(ctx.grid, npc.pos, target)
    go = target && path ? { place, target, path } : null
  }
  if (!go) return wait

  const jitter = 1 + (chance(state, def.id, 'duration') * 2 - 1) * a.spread
  const reason = reasonOf(kind, scores, raw, npc.lastActivity, npc.energy)
  npc.lastActivityStreak = kind === npc.lastActivity ? npc.lastActivityStreak + 1 : 1
  npc.lastActivity = kind
  const action: ActivityAction = {
    type: 'activity',
    kind,
    ...go,
    ticksLeft: Math.max(1, Math.round(a.ticks[kind] * jitter)),
    reason,
  }
  return action
}
