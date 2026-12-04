import { rmSync } from 'node:fs'
import { config } from './config'

// Стирает сохранённый мир. Запускать при остановленном сервере — иначе он сохранит мир снова.
for (const suffix of ['', '-wal', '-shm']) rmSync(config.dbPath + suffix, { force: true })
console.log(`Сохранённый мир удалён (${config.dbPath}). При следующем запуске мир начнётся заново.`)
