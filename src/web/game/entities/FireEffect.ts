import Phaser from 'phaser'

type Area = { x: number; y: number; w: number; h: number }

/** Выше ночного затемнения (огонь светится в темноте), ниже вывесок. */
export const FIRE_DEPTH = 95_000

const FLAMES: { fx: number; fy: number; size: number }[] = [
  { fx: 0.2, fy: 0.78, size: 12 },
  { fx: 0.5, fy: 0.9, size: 14 },
  { fx: 0.8, fy: 0.78, size: 12 },
  { fx: 0.32, fy: 0.5, size: 11 },
  { fx: 0.68, fy: 0.45, size: 12 },
  { fx: 0.5, fy: 0.22, size: 10 },
]
const PUFFS = 4

/**
 * Огонь и дым над зданием: эмодзи 🔥, серые облачка и тёплое свечение, всё на твинах, без новых ассетов.
 * Горит — видно всё; погас — остаётся только дым.
 */
export class FireEffect {
  private readonly flames: Phaser.GameObjects.Text[] = []
  private readonly puffs: Phaser.GameObjects.Ellipse[] = []
  private readonly glow: Phaser.GameObjects.Ellipse

  constructor(private readonly scene: Phaser.Scene, area: Area) {
    this.glow = scene.add
      .ellipse(area.x + area.w / 2, area.y + area.h * 0.7, area.w * 1.5, area.h * 0.9, 0xff8a1f, 0.22)
      .setDepth(FIRE_DEPTH)
      .setBlendMode(Phaser.BlendModes.ADD)
    scene.tweens.add({ targets: this.glow, alpha: 0.38, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })

    for (const [i, f] of FLAMES.entries()) {
      const flame = scene.add
        .text(area.x + area.w * f.fx, area.y + area.h * f.fy, '🔥', { fontSize: `${f.size}px`, resolution: 4 })
        .setOrigin(0.5, 1)
        .setDepth(FIRE_DEPTH)
      scene.tweens.add({
        targets: flame,
        scaleX: 1.15,
        scaleY: 1.3,
        alpha: 0.82,
        duration: 260 + i * 37,
        delay: i * 61,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
      this.flames.push(flame)
    }

    for (let i = 0; i < PUFFS; i++) {
      const puff = scene.add.ellipse(area.x + area.w * (0.3 + 0.13 * i), area.y + area.h * 0.12, 9, 7, 0x4a4a52, 0.6).setDepth(FIRE_DEPTH)
      scene.tweens.add({
        targets: puff,
        y: puff.y - 26,
        scaleX: 1.9,
        scaleY: 1.7,
        alpha: 0,
        duration: 1800,
        delay: i * 450,
        repeat: -1,
        ease: 'Sine.easeOut',
      })
      this.puffs.push(puff)
    }
    this.setBurning(true)
  }

  /** Огонь (и свечение) только пока горит; дым остаётся. */
  setBurning(burning: boolean) {
    for (const flame of this.flames) flame.setVisible(burning)
    this.glow.setVisible(burning)
  }

  /** Сколько огней и клубов дыма сейчас видно — для проверки из консоли. */
  status() {
    return { flames: this.flames.filter((f) => f.visible).length, smoke: this.puffs.filter((p) => p.visible).length }
  }

  destroy() {
    for (const o of [...this.flames, ...this.puffs, this.glow]) {
      this.scene.tweens.killTweensOf(o)
      o.destroy()
    }
  }
}
