import Phaser from 'phaser'
import type { NpcLookId } from '../../../world/content/npcLooks'
import type { Direction, Vec2 } from '../../../world/core/geometry'
import { TILE, idleFrame, lookTexture, walkAnimation } from '../visuals/index'

/** Точка «ног» персонажа: низ тайла по центру (плюс сдвиг, если на тайле несколько NPC). */
const feetOf = (tile: Vec2, offsetX: number) => ({ x: tile.x * TILE + TILE / 2 + offsetX, y: tile.y * TILE + TILE - 2 })

/** NPC на карте: тень, анимированный спрайт и имя. Плавно идёт к тайлу, который пришёл с сервера. */
export class NpcSprite extends Phaser.GameObjects.Container {
  private readonly figure: Phaser.GameObjects.Sprite
  private readonly badge: Phaser.GameObjects.Text
  private tile: Vec2
  private offsetX: number
  private walk: Phaser.Tweens.Tween | null = null
  private fade: Phaser.Tweens.Tween | null = null
  private indoors = false

  constructor(
    scene: Phaser.Scene,
    private readonly look: NpcLookId,
    name: string,
    tile: Vec2,
    facing: Direction,
    offsetX = 0,
    onClick?: () => void,
  ) {
    const feet = feetOf(tile, offsetX)
    super(scene, feet.x, feet.y)
    this.tile = { ...tile }
    this.offsetX = offsetX
    const shadow = scene.add.image(0, 0, 'shadow').setAlpha(0.5)
    this.figure = scene.add.sprite(0, 1, lookTexture(look), idleFrame(facing)).setOrigin(0.5, 1)
    const label = scene.add
      .text(0, -TILE - 1, name, {
        fontFamily: '"Trebuchet MS", "Segoe UI", sans-serif',
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#fff6dc',
        stroke: '#2b1d12',
        strokeThickness: 2,
        resolution: 4,
      })
      .setOrigin(0.5, 1)
    this.badge = scene.add.text(0, -TILE - 10, '', { fontSize: '8px', resolution: 4 }).setOrigin(0.5, 1).setVisible(false)
    this.add([shadow, this.figure, label, this.badge])
    // Кликабельны только те, с кем можно говорить; клик ловит сам спрайт, а не весь контейнер.
    if (onClick) this.figure.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.POINTER_UP, onClick)
    this.setDepth(this.y)
    scene.add.existing(this)
  }

  /** Текст значка над головой; '' — значка нет (для проверки из консоли). */
  get badgeText() {
    return this.badge.visible ? this.badge.text : ''
  }

  /** Спрятан ли NPC внутри здания (спит в доме). */
  get isIndoors() {
    return this.indoors
  }

  /** Новое положение с сервера: идём туда ровно за `durationMs`, либо встаём, если не сдвинулись. */
  goTo(tile: Vec2, facing: Direction, durationMs: number, offsetX = 0) {
    if (tile.x === this.tile.x && tile.y === this.tile.y && offsetX === this.offsetX) {
      if (!this.walk?.isPlaying()) this.stand(facing)
      return
    }
    this.tile = { ...tile }
    this.offsetX = offsetX
    this.walk?.stop()
    this.figure.play(walkAnimation(this.look, facing), true)
    const feet = feetOf(tile, offsetX)
    this.walk = this.scene.tweens.add({
      targets: this,
      x: feet.x,
      y: feet.y,
      duration: durationMs,
      ease: 'Linear',
      onUpdate: () => this.setDepth(this.y),
    })
  }

  /** Заходит в здание (исчезает за `durationMs`) или выходит из него (проявляется у двери). 0 — сразу. */
  setIndoors(indoors: boolean, durationMs: number) {
    if (indoors === this.indoors) return
    this.indoors = indoors
    this.fade?.stop()
    if (durationMs <= 0) {
      this.setAlpha(indoors ? 0 : 1).setVisible(!indoors)
      return
    }
    this.setVisible(true)
    this.fade = this.scene.tweens.add({
      targets: this,
      alpha: indoors ? 0 : 1,
      duration: durationMs,
      onComplete: () => this.setVisible(!this.indoors),
    })
  }

  /** Значок над головой («💤», «💦», …) или null. */
  setBadge(emoji: string | null) {
    if (emoji !== null && this.badge.text !== emoji) this.badge.setText(emoji)
    this.badge.setVisible(emoji !== null)
  }

  private stand(facing: Direction) {
    this.figure.stop()
    this.figure.setFrame(idleFrame(facing))
  }
}
