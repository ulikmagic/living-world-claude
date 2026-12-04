import { balance } from '../world/balance'

/** Настройки запуска сервера. Игровые числа — в src/world/balance.ts. */
export const config = {
  /** Только локальный интерфейс: API не торчит в сеть. */
  host: '127.0.0.1',
  port: 3001,
  tickMs: balance.time.tickMs,
  minutesPerTick: balance.time.minutesPerTick,
  autosaveEveryTicks: balance.storage.autosaveEveryTicks,
  dbPath: 'data/world.db',
}
