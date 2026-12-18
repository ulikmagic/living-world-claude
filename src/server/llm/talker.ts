import Anthropic from '@anthropic-ai/sdk'
import { createLlmClient, estimateCostUsd, LLM_MODEL } from './client'
import { buildMessages, systemPrompt } from './prompt'
import type { DialogTurn } from './prompt'

export type TalkRequest = { npcId: string; history: DialogTurn[]; message: string; observation: string }
export type TalkResult = { text: string; inputTokens: number; outputTokens: number; costUsd: number }

/** Запрос «реплика игрока → реплика NPC». Реализации: настоящая (Claude API) и подставная для тестов. */
export interface Talker {
  talk(request: TalkRequest): Promise<TalkResult>
}

export const MAX_TOKENS = 600
export const TIMEOUT_MS = 20_000
export const MAX_RETRIES = 1

export class TalkFailed extends Error {}

/** Реальная модель. Ключ SDK берёт из окружения; ошибки наружу уходят без текста запроса и ключа. */
export function createClaudeTalker(client: Anthropic = createLlmClient()): Talker {
  return {
    async talk({ npcId, history, message, observation }) {
      let response: Anthropic.Message
      try {
        response = await client.messages.create(
          {
            model: LLM_MODEL,
            max_tokens: MAX_TOKENS,
            output_config: { effort: 'low' },
            system: systemPrompt(npcId),
            messages: buildMessages(history, message, observation),
          },
          { timeout: TIMEOUT_MS, maxRetries: MAX_RETRIES },
        )
      } catch (error) {
        throw new TalkFailed(error instanceof Anthropic.APIError ? `API ${error.status ?? 'без статуса'}` : error instanceof Error ? error.name : 'неизвестная ошибка')
      }
      const text = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('\n')
        .trim()
      if (!text) throw new TalkFailed(`ответ без текста (stop_reason: ${response.stop_reason})`)
      return { text, inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens, costUsd: estimateCostUsd(response.usage) }
    },
  }
}

/** Подставная модель для тестов: отвечает заданной функцией. */
export function createFakeTalker(reply: (request: TalkRequest) => Promise<TalkResult> | TalkResult = () => ({ text: 'Привет!', inputTokens: 100, outputTokens: 20, costUsd: 0.00002 })): Talker {
  return { talk: async (request) => reply(request) }
}
