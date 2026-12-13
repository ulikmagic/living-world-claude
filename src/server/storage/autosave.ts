import type { WorldState } from '../../world/state/world'
import type { Storage } from './index'

/** Сохранение, которое не роняет мир: при ошибке (например, база занята) предупреждает и возвращает false. */
export function trySave(storage: Pick<Storage, 'save'>, state: WorldState): boolean {
  try {
    storage.save(state)
    return true
  } catch (error) {
    console.warn(`Мир не сохранён на такте ${state.tick}: ${error instanceof Error ? error.message : String(error)}`)
    return false
  }
}

/** Подписчик такта: сохраняет раз в `everyTicks` тактов. Неудачу повторит следующее автосохранение. */
export const autosave = (storage: Pick<Storage, 'save'>, everyTicks: number) => (state: WorldState) => {
  if (state.tick % everyTicks === 0) trySave(storage, state)
}
