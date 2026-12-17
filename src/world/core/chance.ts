import type { WorldState } from '../state/world'

/** Быстрый 53-битный строковый хэш (cyrb53). */
function cyrb53(text: string): number {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

/**
 * Псевдослучайное число [0, 1) для решения жителя: хэш от зерна мира, такта, жителя и метки розыгрыша.
 * Состояние не меняется, поэтому `step` остаётся чистой функцией, а одно сохранение даёт одно и то же будущее.
 * Метка нужна, чтобы несколько розыгрышей одного решения (выбор, длительность, цель) не совпадали.
 * Жителю хватает одного решения за такт: второго розыгрыша с той же меткой в тот же такт не бывает.
 */
export function chance(state: Pick<WorldState, 'seed' | 'tick'>, npcId: string, label: string): number {
  return cyrb53(`${state.seed}:${state.tick}:${npcId}:${label}`) / 2 ** 53
}
