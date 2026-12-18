/**
 * Проверка подключения к Claude API: одна реплика Анны через тот же Talker, что и в игре.
 * Запуск: `npm run llm:smoke` (ключ — ANTHROPIC_API_KEY из .env).
 */
import { createClaudeTalker } from './talker'

const observation =
  'Время: 7:40, утро.\nТы работаешь — «Пекарня» (причина: так тебе по характеру).\nТы стоишь у места «Пекарня».\nСамочувствие: бодрая.\nРядом никого не видно.\nПожара поблизости нет.'

try {
  const result = await createClaudeTalker().talk({ npcId: 'anna', history: [], message: 'Привет! Я тут новенький. Чем ты занимаешься?', observation })
  console.log(`\nАнна: ${result.text}\n`)
  console.log(`Токены: вход ${result.inputTokens}, выход ${result.outputTokens} (включая скрытое рассуждение)`)
  console.log(`Примерная стоимость: $${result.costUsd.toFixed(6)}`)
} catch (error) {
  console.error(`Не получилось: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`)
  process.exitCode = 1
}
