import { balance } from '../../world/balance'
import type { WorldContent } from '../../world/content/types/world'
import type { WorldState } from '../../world/state/world'

export type ConnectionStatus = 'connecting' | 'live' | 'offline'

export type DialogTurn = { role: 'user' | 'npc'; text: string }
export type TalkResult = { ok: true; reply: string } | { ok: false; error: string }

type Snapshot = { content: WorldContent; state: WorldState; tickMs: number }

/** JSON из SSE-события. Приведение нужно, потому что файл проверяется и без DOM-типов (из теста). */
const dataOf = <T>(event: Event) => JSON.parse((event as MessageEvent).data as string) as T

/**
 * Подписка на живой мир по SSE. Обычный TS без Vue: его читают и Phaser-сцена, и Vue HUD.
 * После переподключения сервер присылает свежий снимок. На самопереподключение EventSource полагаться нельзя:
 * dev-прокси не закрывает поток умершего сервера (ошибки нет вовсе), а после ответа 502 браузер сдаётся.
 * Поэтому, если события перестали приходить, клиент сам создаёт соединение заново.
 */
export class WorldClient {
  content: WorldContent | null = null
  state: WorldState | null = null
  tickMs = 500
  status: ConnectionStatus = 'connecting'
  private listeners = new Set<() => void>()
  private source: EventSource | null = null
  private watchdog: ReturnType<typeof setTimeout> | undefined

  connect(url = '/api/stream') {
    if (!this.source) this.open(url)
  }

  private open(url: string) {
    const source = new EventSource(url)
    source.addEventListener('snapshot', (event) => {
      const snapshot = dataOf<Snapshot>(event)
      this.content = snapshot.content
      this.state = snapshot.state
      this.tickMs = snapshot.tickMs
      this.expectNextEvent(url)
      this.setStatus('live')
    })
    source.addEventListener('state', (event) => {
      this.state = dataOf<WorldState>(event)
      this.expectNextEvent(url)
      this.setStatus('live')
    })
    source.addEventListener('error', () => {
      this.setStatus(source.readyState === EventSource.CLOSED ? 'offline' : 'connecting')
    })
    this.source = source
    this.expectNextEvent(url)
  }

  /** Перезаводит сторожевой таймер: не дождались события — открываем новое соединение. */
  private expectNextEvent(url: string) {
    clearTimeout(this.watchdog)
    this.watchdog = setTimeout(() => {
      this.source?.close()
      // «Нет связи» не меняем на «подключаемся», пока сервер не ответил: иначе статус будет мигать.
      if (this.status === 'live') this.setStatus('connecting')
      this.open(url)
    }, balance.connection.staleAfterMs)
  }

  /** Просит сервер поджечь здание. Мир меняет только сервер: состояние придёт со следующим тактом. true — загорелось. */
  async ignite(buildingId: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/buildings/${encodeURIComponent(buildingId)}/fire`, { method: 'POST' })
      return res.status === 202
    } catch {
      return false
    }
  }

  /** Реплика игроку от NPC. Ошибка — код сервера (`asleep`, `busy`, `limit`, `llm-off`, `llm-failed`…) или `network`. */
  async talk(npcId: string, message: string, history: DialogTurn[]): Promise<TalkResult> {
    try {
      const res = await fetch(`/api/npcs/${encodeURIComponent(npcId)}/talk`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message, history }),
      })
      const body = (await res.json().catch(() => ({}))) as { reply?: string; error?: string }
      if (res.ok && typeof body.reply === 'string') return { ok: true, reply: body.reply }
      return { ok: false, error: body.error ?? 'network' }
    } catch {
      return { ok: false, error: 'network' }
    }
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
