import { ContentEntity } from './ContentEntity'
import { invalidPalette, invalidSprite, rasterize } from './PixelCanvas'
import type { PixelPalette, PixelPath } from './PixelCanvas'

export type { PixelPalette, PixelPath }

const basePalette: PixelPalette = { o: '#17212d', s: '#365264', m: '#70d9e5', l: '#def9ff', a: '#f0ae65' }
const tierColors = ['#86bac3', '#e8ac76', '#ec89ba', '#e5cf74', '#81bffa', '#b9a0ed', '#88deba', '#f7c6fa']
const digits = [
  ['.m.', 'mm.', '.m.', '.m.', 'mmm'],
  ['mm.', '..m', '.m.', 'm..', 'mmm'],
  ['mm.', '..m', '.m.', '..m', 'mm.'],
  ['m.m', 'm.m', 'mmm', '..m', '..m'],
  ['mmm', 'm..', 'mm.', '..m', 'mm.'],
  ['.mm', 'm..', 'mm.', 'm.m', '.m.'],
  ['mmm', '..m', '.m.', '.m.', '.m.'],
  ['.m.', 'm.m', '.m.', 'm.m', '.m.'],
]

export class PixelArtIcon extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly family: string
  readonly paths: readonly PixelPath[]
  private readonly sprite: readonly string[]
  private readonly palette: PixelPalette
  private readonly tier: number | undefined
  private readonly marker: readonly string[] | undefined

  constructor(id: string, name: string, family: string, sprite: readonly string[],
    palette: PixelPalette = {}, tier?: number, marker?: readonly string[], markerColor = '#70d9e5') {
    super()
    this.id = id
    this.name = name
    this.description = `Pixel artwork for ${name}.`
    this.family = family
    this.sprite = sprite
    this.palette = { ...basePalette, ...palette }
    this.tier = tier
    this.marker = marker
    const errors = this.validate()
    if (errors.length) throw new Error(errors.join('\n'))
    this.paths = [
      ...this.draw(sprite, 4, tier !== undefined || marker ? 1 : 3, this.palette),
      ...(tier === undefined ? [] : [
        { d: 'M18 17h6v7h-6z', fill: '#17212d' },
        ...this.draw(digits[tier], 20, 18, { m: tierColors[tier] }),
      ]),
      ...(marker ? [
        { d: 'M0 17h7v7h-7z', fill: '#17212d' },
        ...this.draw(marker, 1, 18, { m: markerColor }),
      ] : []),
    ]
  }

  private draw(sprite: readonly string[], x: number, y: number, palette: PixelPalette): PixelPath[] {
    return rasterize(sprite, x, y, palette, this.id)
  }

  override validate(): string[] {
    const errors = super.validate()
    if (invalidSprite(this.sprite, this.palette, 16)) errors.push(`${this.id}: invalid 16x16 sprite`)
    if (this.tier !== undefined && (!Number.isInteger(this.tier) || this.tier < 0 || this.tier > 7)) errors.push(`${this.id}: invalid artwork tier`)
    if (this.marker && (this.marker.length !== 5 || this.marker.some((row) => row.length !== 5 || /[^.m]/.test(row)))) errors.push(`${this.id}: invalid activity marker`)
    if (invalidPalette(this.palette)) errors.push(`${this.id}: invalid pixel palette`)
    return errors
  }
}
