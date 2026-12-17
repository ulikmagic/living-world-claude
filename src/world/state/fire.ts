/** Пожар в мире. Один на весь мир; `WorldState.fire === null` — ничего не горит. Обычный JSON: уходит в SQLite и по SSE. */
export type FireState = {
  buildingId: string
  /** Запас огня в тактах; 0 — погас, идёт дым. */
  left: number
  /** Сколько тактов ещё дымит после огня. */
  smokeLeft: number
  /** Кто заметил огонь (в порядке замечания). */
  noticedBy: string[]
  /** Кто хоть раз тушил. */
  helpedBy: string[]
}
