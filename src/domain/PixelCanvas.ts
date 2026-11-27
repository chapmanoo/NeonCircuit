export type PixelPalette = Readonly<Record<string, string>>
export interface PixelPath { readonly d: string; readonly fill: string }

export const transparentPixel = '.'

/** Mutable pixel grid used to compose sprites from reusable layers ('.' is transparent). */
export class PixelCanvas {
  readonly width: number
  readonly height: number
  private readonly cells: string[][]

  constructor(width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('Invalid pixel canvas size')
    this.width = width
    this.height = height
    this.cells = Array.from({ length: height }, () => Array<string>(width).fill(transparentPixel))
  }

  stamp(sprite: readonly string[], x = 0, y = 0): this {
    sprite.forEach((row, dy) => [...row].forEach((cell, dx) => {
      const column = x + dx
      const line = y + dy
      if (cell !== transparentPixel && column >= 0 && line >= 0 && column < this.width && line < this.height) this.cells[line][column] = cell
    }))
    return this
  }

  rows(): string[] { return this.cells.map((row) => row.join('')) }
}

export function rasterize(sprite: readonly string[], x: number, y: number, palette: PixelPalette, owner: string): PixelPath[] {
  const paths = new Map<string, string>()
  sprite.forEach((row, dy) => [...row].forEach((cell, dx) => {
    if (cell === transparentPixel) return
    const fill = palette[cell]
    if (!fill) throw new Error(`${owner}: unknown pixel color ${cell}`)
    paths.set(fill, `${paths.get(fill) ?? ''}M${x + dx} ${y + dy}h1v1h-1z`)
  }))
  return [...paths].map(([fill, d]) => ({ d, fill }))
}

export function invalidPalette(palette: PixelPalette): boolean {
  return Object.values(palette).some((color) => !/^#[0-9a-f]{6}$/i.test(color))
}

export function invalidSprite(sprite: readonly string[], palette: PixelPalette, maximumSize: number): boolean {
  return !sprite.length || sprite.length > maximumSize || !sprite.some((row) => /[^.]/.test(row)) ||
    sprite.some((row) => row.length > maximumSize || [...row].some((cell) => cell !== transparentPixel && !palette[cell]))
}
