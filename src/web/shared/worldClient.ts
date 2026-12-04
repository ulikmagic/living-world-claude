import type { WorldContent } from '../../world/content/types/world'
import type { WorldState } from '../../world/state/world'

export type ConnectionStatus = 'connecting' | 'live' | 'offline'

type Snapshot = { content: WorldContent; state: WorldState; tickMs: number }

/**
 * Подписка на живой мир по SSE. Обычный TS без Vue: его читают и Phaser-сцена, и Vue HUD.
 * Браузер сам переподключает EventSource и после переподключения получает свежий снимок.
 */
class WorldClient {
  content: WorldContent | null = null
  state: WorldState | null = null
  tickMs = 500
  status: ConnectionStatus = 'connecting'
  private listeners = new Set<() => void>()
  private source: EventSource | null = null

  connect(url = '/api/stream') {
    if (this.source) return
    const source = new EventSource(url)
    source.addEventListener('snapshot', (event: MessageEvent<string>) => {
      const snapshot = JSON.parse(event.data) as Snapshot
      this.content = snapshot.content
      this.state = snapshot.state
      this.tickMs = snapshot.tickMs
      this.setStatus('live')
    })
    source.addEventListener('state', (event: MessageEvent<string>) => {
      this.state = JSON.parse(event.data) as WorldState
      this.setStatus('live')
    })
    source.addEventListener('error', () => {
      this.setStatus(source.readyState === EventSource.CLOSED ? 'offline' : 'connecting')
    })
    this.source = source
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private setStatus(status: ConnectionStatus) {
    this.status = status
    for (const listener of this.listeners) listener()
  }
}

export const worldClient = new WorldClient()
