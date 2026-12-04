import Phaser from 'phaser'
import { buildingTypes } from '../../../world/content/buildingTypes'
import { propTypes } from '../../../world/content/propTypes'
import type { WorldContent } from '../../../world/content/types/world'
import type { WorldState } from '../../../world/state/world'
import { worldClient } from '../../shared/worldClient'
import { NIGHT_COLOR, nightAlpha } from '../visuals/dayNight'
import { NpcSprite } from '../entities/NpcSprite'
import { TILE, groundTile } from '../visuals/index'

const SIGN_DEPTH = 100_000
const NIGHT_DEPTH = 90_000

/** Рисует мир из worldClient: статику строит один раз, NPC и освещение обновляет каждый такт. */
export class WorldScene extends Phaser.Scene {
  private contentKey = ''
  private npcs = new Map<string, NpcSprite>()
  private night: Phaser.GameObjects.Rectangle | null = null

  constructor() {
    super('world')
  }

  create() {
    this.contentKey = ''
    this.npcs.clear()
    const unsubscribe = worldClient.subscribe(() => this.sync())
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe()
      this.scale.off(Phaser.Scale.Events.RESIZE, this.fitCamera, this)
    })
    this.exposeForDebugging()
    this.sync()
  }

  private sync() {
    const { content, state } = worldClient
    if (!content || !state) return
    const key = JSON.stringify(content)
    if (this.contentKey && key !== this.contentKey) {
      // Сервер перезапустился с другим контентом (например, новое здание) — перестраиваем сцену.
      this.scene.restart()
      return
    }
    if (!this.contentKey) {
      this.build(content)
      this.contentKey = key
    }
    this.apply(content, state)
  }

  private build(content: WorldContent) {
    const data = content.ground.map((row, y) => row.map((_, x) => groundTile(content, x, y)))
    const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE })
    const tiles = map.addTilesetImage('floor')
    if (tiles) map.createLayer(0, tiles, 0, 0)?.setDepth(-1)

    for (const b of content.buildings) {
      const { size } = buildingTypes[b.type]
      this.add
        .image(b.pos.x * TILE, b.pos.y * TILE, 'village', `building:${b.type}`)
        .setOrigin(0)
        .setDepth((b.pos.y + size.h) * TILE)
      this.add
        .text((b.pos.x + size.w / 2) * TILE, b.pos.y * TILE + 1, b.name, {
          fontFamily: '"Trebuchet MS", "Segoe UI", sans-serif',
          fontSize: '7px',
          fontStyle: 'bold',
          color: '#ffe9a8',
          backgroundColor: '#3b2a1acc',
          padding: { x: 3, y: 1 },
          resolution: 4,
        })
        .setOrigin(0.5, 1)
        .setDepth(SIGN_DEPTH)
    }

    for (const p of content.props) {
      const type = propTypes[p.type]
      // Проходимый декор (ростки) лежит на земле — под ногами персонажей.
      const depth = type.blocks ? (p.pos.y + type.size.h) * TILE : 0
      this.add.image(p.pos.x * TILE, p.pos.y * TILE, 'village', `prop:${p.type}`).setOrigin(0).setDepth(depth)
    }

    this.night = this.add
      .rectangle(0, 0, content.size.w * TILE, content.size.h * TILE, NIGHT_COLOR, 0)
      .setOrigin(0)
      .setDepth(NIGHT_DEPTH)
    this.fitCamera()
  }

  private apply(content: WorldContent, state: WorldState) {
    // NPC на одном тайле раздвигаем по горизонтали, чтобы они не сливались в одну фигуру.
    const onTile = new Map<string, string[]>()
    for (const [id, npc] of Object.entries(state.npcs)) {
      const key = `${npc.pos.x},${npc.pos.y}`
      onTile.set(key, [...(onTile.get(key) ?? []), id])
    }
    for (const def of content.npcs) {
      const npc = state.npcs[def.id]
      if (!npc) continue
      const group = onTile.get(`${npc.pos.x},${npc.pos.y}`) ?? [def.id]
      const offsetX = (group.indexOf(def.id) - (group.length - 1) / 2) * 7
      const sprite = this.npcs.get(def.id)
      if (sprite) sprite.goTo(npc.pos, npc.facing, worldClient.tickMs, offsetX)
      else this.npcs.set(def.id, new NpcSprite(this, def.look, def.name, npc.pos, npc.facing, offsetX))
    }
    this.night?.setFillStyle(NIGHT_COLOR, nightAlpha(state.minutes))
  }

  /** Вписывает карту в холст; при достаточном месте масштаб целый, чтобы пиксели были ровными. */
  private fitCamera() {
    const content = worldClient.content
    if (!content) return
    const width = content.size.w * TILE
    const height = content.size.h * TILE
    const fit = Math.min(this.scale.width / width, this.scale.height / height)
    const camera = this.cameras.main
    camera.setZoom(fit >= 2 ? Math.floor(fit) : fit)
    camera.centerOn(width / 2, height / 2)
  }

  /** В dev-режиме сцена доступна из консоли браузера: window.__LW__.npcs(). */
  private exposeForDebugging() {
    if (!import.meta.env.DEV) return
    const debug = {
      scene: this,
      npcs: () => [...this.npcs].map(([id, s]) => ({ id, x: Math.round(s.x), y: Math.round(s.y) })),
    }
    ;(window as unknown as { __LW__: typeof debug }).__LW__ = debug
  }
}
