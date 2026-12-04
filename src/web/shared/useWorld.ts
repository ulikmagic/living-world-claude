import { onUnmounted, shallowRef } from 'vue'
import { worldClient } from './worldClient'

/** Реактивная обёртка над worldClient для Vue-компонентов. */
export function useWorld() {
  const content = shallowRef(worldClient.content)
  const state = shallowRef(worldClient.state)
  const status = shallowRef(worldClient.status)
  const stop = worldClient.subscribe(() => {
    content.value = worldClient.content
    state.value = worldClient.state
    status.value = worldClient.status
  })
  onUnmounted(stop)
  return { content, state, status }
}
