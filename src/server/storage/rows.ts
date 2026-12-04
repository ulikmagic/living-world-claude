import type { NpcState } from '../../world/state/npc'
import type { WorldState } from '../../world/state/world'

/** Строка таблицы entity_state. */
export type EntityRow = { kind: string; id: string; state: string }

/** Мир → строки: время мира отдельной строкой, каждый житель — своей. Новый вид состояния = ещё один kind. */
export function toRows(state: WorldState): EntityRow[] {
  const { npcs, ...clock } = state
  return [
    { kind: 'world', id: 'clock', state: JSON.stringify(clock) },
    ...Object.entries(npcs).map(([id, npc]) => ({ kind: 'npc', id, state: JSON.stringify(npc) })),
  ]
}

/** Строки → мир. null, если сохранённого мира нет. */
export function fromRows(rows: EntityRow[]): WorldState | null {
  const clock = rows.find((r) => r.kind === 'world' && r.id === 'clock')
  if (!clock) return null
  const npcs: Record<string, NpcState> = {}
  for (const row of rows) if (row.kind === 'npc') npcs[row.id] = JSON.parse(row.state) as NpcState
  return { ...(JSON.parse(clock.state) as Omit<WorldState, 'npcs'>), npcs }
}
