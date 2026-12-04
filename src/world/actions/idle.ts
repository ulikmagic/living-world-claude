import { defineAction } from './types'

export type IdleAction = { type: 'idle'; ticksLeft: number }

/** Стоит на месте заданное число тактов. */
export const idle = defineAction<IdleAction>({
  type: 'idle',
  update(action) {
    action.ticksLeft -= 1
    return action.ticksLeft <= 0 ? 'done' : 'running'
  },
})
