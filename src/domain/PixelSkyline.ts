export interface SkylineOptions {
  readonly minimumHeight: number
  readonly maximumHeight: number
  readonly minimumWidth: number
  readonly maximumWidth: number
  readonly windowChance?: number
}

export interface SkylineBuilding { readonly x: number; readonly width: number; readonly height: number; readonly antenna: number }

/** Deterministic pixel skyline: the same seed always draws the same city block. */
export class PixelSkyline {
  readonly width: number
  readonly height: number
  readonly buildings: readonly SkylineBuilding[]
  readonly silhouettePath: string
  readonly windowPaths: readonly string[]
  private seed: number

  constructor(width: number, height: number, seed: number, options: SkylineOptions, windowTones = 3) {
    if (options.minimumHeight < 1 || options.maximumHeight > height || options.minimumWidth < 3 || options.maximumWidth < options.minimumWidth) {
      throw new Error('Invalid skyline options')
    }
    this.width = width
    this.height = height
    this.seed = seed >>> 0 || 1
    const buildings: SkylineBuilding[] = []
    for (let x = 0; x < width;) {
      const buildingWidth = this.between(options.minimumWidth, options.maximumWidth)
      buildings.push({ x, width: buildingWidth, height: this.between(options.minimumHeight, options.maximumHeight),
        antenna: this.random() < .25 ? this.between(2, 5) : 0 })
      x += buildingWidth + (this.random() < .3 ? 1 : 0)
    }
    this.buildings = buildings
    this.silhouettePath = buildings.map((building) => {
      const top = height - building.height
      const mast = building.antenna ? `M${building.x + Math.floor(building.width / 2)} ${top - building.antenna}h1v${building.antenna}h-1z` : ''
      return `M${building.x} ${top}h${building.width}v${building.height}h-${building.width}z${mast}`
    }).join('')
    const windows = Array.from({ length: windowTones }, () => '')
    for (const building of buildings) {
      for (let y = height - building.height + 2; y < height - 2; y += 3) {
        for (let x = building.x + 1; x < building.x + building.width - 1; x += 2) {
          if (this.random() < (options.windowChance ?? .22)) windows[this.between(0, windowTones - 1)] += `M${x} ${y}h1v1h-1z`
        }
      }
    }
    this.windowPaths = windows
  }

  private random(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private between(minimum: number, maximum: number): number {
    return minimum + Math.floor(this.random() * (maximum - minimum + 1))
  }
}
