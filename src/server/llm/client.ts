import Anthropic from '@anthropic-ai/sdk'

/** Недорогая модель для реплик NPC. */
export const LLM_MODEL = 'claude-haiku-5-5'

/** Цены Haiku 5.5, $ за 1M токенов (промпт до 100K). Источник — прайс Anthropic, сверено 2026-12. */
const PRICE_PER_MTOK = { input: 0.1, output: 0.5 }

/** Ключ SDK берёт из ANTHROPIC_API_KEY сам; в коде и логах он не появляется. */
export function createLlmClient(): Anthropic {
  return new Anthropic()
}

/** Примерная стоимость запроса в долларах (без учёта кэша промптов). */
export function estimateCostUsd(usage: Anthropic.Usage): number {
  return (usage.input_tokens * PRICE_PER_MTOK.input + usage.output_tokens * PRICE_PER_MTOK.output) / 1_000_000
}
