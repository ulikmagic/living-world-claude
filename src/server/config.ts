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
  talk: {
    /** Запросов к модели в час на процесс сервера (защита расходов). */
    perHour: 60,
    /** Откуда браузер может говорить с NPC: только свой dev-клиент. */
    allowedOrigins: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    maxMessageChars: 300,
    maxHistoryTurns: 6,
    maxHistoryTurnChars: 600,
  },
}
