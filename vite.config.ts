import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    // Если порт занят — падаем, а не переезжаем молча на другой: URL должен быть предсказуемым.
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3001' },
    // SQLite пишет в data/ каждые несколько секунд — не перезагружаем страницу из-за этого.
    watch: { ignored: ['**/data/**'] },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
