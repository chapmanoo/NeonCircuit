import { ContentEntity } from './ContentEntity'
import { invalidPalette, invalidSprite, rasterize } from './PixelCanvas'
import type { PixelPalette, PixelPath } from './PixelCanvas'

/** A looping, frame-by-frame pixel sprite. Frames share one size and palette. */
export class PixelAnimation extends ContentEntity {
  static readonly maximumSize = 32
  readonly id: string
  readonly name: string
  readonly description: string
  readonly width: number
  readonly height: number
  readonly frameDurationMs: number
  readonly frames: readonly (readonly PixelPath[])[]
  private readonly sprites: readonly (readonly string[])[]
  private readonly palette: PixelPalette

  constructor(id: string, name: string, sprites: readonly (readonly string[])[], palette: PixelPalette, frameDurationMs = 240) {
    super()
    this.id = id
    this.name = name
    this.description = `Pixel animation for ${name}.`
    this.sprites = sprites
    this.palette = palette
    this.frameDurationMs = frameDurationMs
    this.height = Math.max(0, ...sprites.map((sprite) => sprite.length))
    this.width = Math.max(0, ...sprites.flatMap((sprite) => sprite.map((row) => row.length)))
    const errors = this.validate()
    if (errors.length) throw new Error(errors.join('\n'))
    this.frames = sprites.map((sprite) => rasterize(sprite, 0, 0, palette, id))
  }

  get cycleMs(): number { return this.frames.length * this.frameDurationMs }

  override validate(): string[] {
    const errors = super.validate()
    if (this.sprites.length < 2) errors.push(`${this.id}: animations need at least two frames`)
    if (invalidPalette(this.palette)) errors.push(`${this.id}: invalid pixel palette`)
    this.sprites.forEach((sprite, index) => {
      if (invalidSprite(sprite, this.palette, PixelAnimation.maximumSize)) errors.push(`${this.id}: invalid frame ${index + 1}`)
      if (sprite.length !== this.height || sprite.some((row) => row.length !== this.width)) errors.push(`${this.id}: frame ${index + 1} size differs`)
    })
    if (!Number.isInteger(this.frameDurationMs) || this.frameDurationMs < 60 || this.frameDurationMs > 2000) errors.push(`${this.id}: invalid frame duration`)
    return errors
  }
}
