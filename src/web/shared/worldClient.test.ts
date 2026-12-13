import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { balance } from '../../world/balance'
import { WorldClient } from './worldClient'

const { staleAfterMs } = balance.connection

/** Подставной EventSource: тест сам решает, какие события «пришли с сервера». */
class FakeEventSource extends EventTarget {
  static CLOSED = 2
  static opened: FakeEventSource[] = []
  readyState = 1

  constructor() {
    super()
    FakeEventSource.opened.push(this)
  }

  close() {
    this.readyState = FakeEventSource.CLOSED
  }

  sendState(tick: number) {
    this.dispatchEvent(new MessageEvent('state', { data: JSON.stringify({ tick }) }))
  }

  /** Прокси ответил 502: браузер закрывает соединение и больше не пытается. */
  fail() {
    this.close()
    this.dispatchEvent(new Event('error'))
  }
}

const last = () => FakeEventSource.opened.at(-1)!

describe('связь с сервером', () => {
  let client: WorldClient

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('EventSource', FakeEventSource)
    FakeEventSource.opened = []
    client = new WorldClient()
    client.connect()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('пока события идут, соединение не пересоздаётся', () => {
    for (let tick = 1; tick <= 40; tick++) {
      vi.advanceTimersByTime(500)
      last().sendState(tick)
    }
    expect(FakeEventSource.opened).toHaveLength(1)
    expect(client.status).toBe('live')
  })

  it('поток замолчал без ошибки: статус меняется и открывается новое соединение', () => {
    last().sendState(1)
    vi.advanceTimersByTime(staleAfterMs)

    expect(FakeEventSource.opened).toHaveLength(2)
    expect(FakeEventSource.opened[0]!.readyState).toBe(FakeEventSource.CLOSED)
    expect(client.status).toBe('connecting')

    last().sendState(2)
    expect(client.status).toBe('live')
    expect(client.state?.tick).toBe(2)
  })

  it('сервер долго лежит и отвечает 502: пробуем снова, пока не поднимется', () => {
    last().sendState(1)
    vi.advanceTimersByTime(staleAfterMs)
    for (let attempt = 0; attempt < 3; attempt++) {
      last().fail()
      expect(client.status).toBe('offline')
      vi.advanceTimersByTime(staleAfterMs)
    }
    expect(FakeEventSource.opened).toHaveLength(5)
    expect(client.status).toBe('offline')

    last().sendState(9)
    expect(client.status).toBe('live')
  })
})
