import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { balance } from '../../world/balance'
import type { WorldState } from '../../world/state/world'
import { fromRows, toRows } from './rows'
import type { EntityRow } from './rows'
import { SCHEMA_SQL } from './schema'

/** Живое состояние в SQLite: по строке на сущность, внутри строки — JSON. */
export function openStorage(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path, { timeout: balance.storage.busyTimeoutMs })
  db.exec(SCHEMA_SQL)
  const upsert = db.prepare(`
    INSERT INTO entity_state (kind, id, state, saved_at) VALUES (?, ?, ?, ?)
    ON CONFLICT (kind, id) DO UPDATE SET state = excluded.state, saved_at = excluded.saved_at
  `)
  const selectAll = db.prepare('SELECT kind, id, state FROM entity_state')

  return {
    load(): WorldState | null {
      return fromRows(selectAll.all() as EntityRow[]) ?? loadLegacySnapshot(db)
    },
    save(state: WorldState) {
      const now = new Date().toISOString()
      db.exec('BEGIN')
      try {
        // Удалённые из контента жители не должны оживать из старых строк.
        db.exec("DELETE FROM entity_state WHERE kind = 'npc'")
        for (const row of toRows(state)) upsert.run(row.kind, row.id, row.state, now)
        db.exec('COMMIT')
      } catch (error) {
        // Без отката транзакция останется открытой, и все следующие сохранения упадут.
        if (db.isTransaction) db.exec('ROLLBACK')
        throw error
      }
    },
    close() {
      db.close()
    },
  }
}

export type Storage = ReturnType<typeof openStorage>

/** Мир, сохранённый до перехода на строки по сущностям (таблица snapshot), — чтобы он не обнулился. */
function loadLegacySnapshot(db: DatabaseSync): WorldState | null {
  const table = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'snapshot'").get()
  if (!table) return null
  const row = db.prepare('SELECT state FROM snapshot WHERE id = 1').get() as { state: string } | undefined
  return row ? (JSON.parse(row.state) as WorldState) : null
}
