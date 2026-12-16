import { step } from '../world/core/engine'
import type { TickContext } from '../world/core/tick'
import type { WorldState } from '../world/state/world'

type Listener = (state: WorldState) => void

/** Крутит такты мира и раздаёт новое состояние подписчикам (SSE-клиенты, автосохранение). */
export function createLoop(initial: WorldState, ctx: TickContext, tickMs: number) {
  let state = initial
  let timer: ReturnType<typeof setInterval> | undefined
  const listeners = new Set<Listener>()

  const loop = {
    get state() {
      return state
    },
    /** Команда игрока: заменяет состояние между тактами. Подписчиков не уведомляет — изменение уйдёт со следующим тактом. */
    apply(next: WorldState) {
      state = next
    },
    /** Один такт вручную — для тестов и отладки. */
    tick() {
      state = step(state, ctx)
      for (const listener of listeners) listener(state)
    },
    start() {
      timer ??= setInterval(loop.tick, tickMs)
    },
    stop() {
      clearInterval(timer)
      timer = undefined
    },
    subscribe(listener: Listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
  return loop
}

export type WorldLoop = ReturnType<typeof createLoop>
