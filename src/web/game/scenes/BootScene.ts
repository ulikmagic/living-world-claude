import Phaser from 'phaser'
import { npcLooks } from '../../../world/content/npcLooks'
import {
  DIRECTIONS,
  TILE,
  buildingSprites,
  images,
  lookTexture,
  npcLookSheets,
  propSprites,
  walkAnimation,
  walkFrames,
} from '../visuals/index'
import type { TileRect } from '../visuals/index'

/** Загружает картинки, нарезает кадры зданий и декора, создаёт анимации ходьбы. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot')
  }

  preload() {
    this.load.image('floor', images.floor)
    this.load.image('village', images.village)
    this.load.image('shadow', images.shadow)
    for (const look of npcLooks) {
      this.load.spritesheet(lookTexture(look), npcLookSheets[look].url, { frameWidth: TILE, frameHeight: TILE })
    }
  }

  create() {
    const village = this.textures.get('village')
    const addFrame = (name: string, r: TileRect) => village.add(name, 0, r.x * TILE, r.y * TILE, r.w * TILE, r.h * TILE)
    for (const [type, rect] of Object.entries(buildingSprites)) addFrame(`building:${type}`, rect)
    for (const [type, rect] of Object.entries(propSprites)) addFrame(`prop:${type}`, rect)

    for (const look of npcLooks) {
      for (const dir of DIRECTIONS) {
        this.anims.create({
          key: walkAnimation(look, dir),
          frames: this.anims.generateFrameNumbers(lookTexture(look), { frames: walkFrames(dir) }),
          frameRate: 8,
          repeat: -1,
        })
      }
    }
    this.scene.start('world')
  }
}
