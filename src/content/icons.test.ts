import { describe, expect, it } from 'vitest'
import { itemRegistry } from './items'
import { activityRegistry } from './activities'
import { skillRegistry } from './skills'
import { iconRegistry } from './icons'
import { PixelArtIcon } from '../domain/PixelArtIcon'
import { petRegistry } from './pets'
import { pixelSprites } from './pixelSprites'

describe('pixel artwork coverage', () => {
  it('keeps every NEKO-01 limb connected to its body', () => {
    const sprite = pixelSprites.cyberCat
    const occupied = new Set<number>()
    sprite.forEach((row, y) => {
      [...row].forEach((pixel, x) => {
        if (pixel !== '.') occupied.add(y * 32 + x)
      })
    })
    const pending = [occupied.values().next().value!]
    const connected = new Set<number>()
    while (pending.length > 0) {
      const pixel = pending.pop()!
      if (connected.has(pixel)) continue
      connected.add(pixel)
      const x = pixel % 32
      const y = Math.floor(pixel / 32)
      for (const [nextX, nextY] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const next = nextY * 32 + nextX
        if (nextX >= 0 && nextX < 32 && nextY >= 0 && nextY < 32 && occupied.has(next)) pending.push(next)
      }
    }
    expect(connected.size).toBe(occupied.size)
  })

  it('provides distinct pet artwork and all companion palette choices', () => {
    const baseArt = petRegistry.all().map((pet) => {
      const icon = iconRegistry.get(`pet:${pet.id}`)!
      expect(icon.validate()).toEqual([])
      for (const palette of pet.palettes) {
        const variant = iconRegistry.get(`pet:${pet.id}${palette.id === 'base' ? '' : `:${palette.id}`}`)!
        expect(variant.validate()).toEqual([])
      }
      return JSON.stringify([icon.paths, icon.image])
    })
    expect(new Set(baseArt).size).toBe(petRegistry.all().length)
    for (const pet of petRegistry.all().filter((entry) => entry.marketSource)) {
      const base = iconRegistry.get(`pet:${pet.id}`)!
      const golden = iconRegistry.get(`pet:${pet.id}:golden`)!
      expect(base.frameSize, pet.id).toBe(32)
      expect(base.image?.src, pet.id).toBeTruthy()
      expect(golden.image?.src, pet.id).toBeTruthy()
      expect(golden.image?.src, pet.id).not.toBe(base.image?.src)
    }
    for (const color of ['green', 'purple', 'blue', 'red', 'black', 'white']) {
      expect(iconRegistry.get(`pet:prismatic_slime:${color}`)!.paths).toEqual(iconRegistry.get(`pet:${color}_slime`)!.paths)
    }
  })

  it('preserves the concept companion silhouettes and animation families in golden artwork', () => {
    for (const [id, family] of [['neko_01', 'cyberCat'], ['nova_ferret', 'ferret'], ['cockatiel', 'cockatiel']]) {
      const base = iconRegistry.get(`pet:${id}`)!
      const golden = iconRegistry.get(`pet:${id}:golden`)!
      expect(base.family).toBe(family)
      expect(golden.family).toBe(family)
      expect(golden.paths.map((path) => path.d)).toEqual(base.paths.map((path) => path.d))
      expect(golden.paths).not.toEqual(base.paths)
    }
  })

  it('supports larger companion frames without changing the compact icon default', () => {
    const sprite = Array.from({ length: 32 }, (_, row) => row === 30 ? `${'.'.repeat(31)}m` : '.'.repeat(32))
    const large = new PixelArtIcon('large', 'Large Companion', 'test', sprite, {}, undefined, undefined, undefined, 32)
    expect(large.canvasSize).toBe(40)
    expect(large.paths).toContainEqual({ d: 'M35 33h1v1h-1z', fill: '#70d9e5' })
    expect(() => new PixelArtIcon('compact', 'Compact Companion', 'test', sprite)).toThrow(/invalid 16x16 sprite/)
    expect(iconRegistry.get('pet:green_slime')!.canvasSize).toBe(24)
    for (const id of ['neko_01', 'nova_ferret', 'cockatiel']) {
      const base = iconRegistry.get(`pet:${id}`)!
      const golden = iconRegistry.get(`pet:${id}:golden`)!
      expect(base.canvasSize).toBeGreaterThan(24)
      expect(golden.canvasSize).toBe(base.canvasSize)
    }
  })

  it('provides validated pixel artwork for every registered item, activity and skill', () => {
    for (const [kind, entries] of [
      ['item', itemRegistry.all()], ['activity', activityRegistry.all()], ['skill', skillRegistry.all()],
    ] as const) {
      for (const entry of entries) {
        const icon = iconRegistry.get(`${kind}:${entry.id}`)
        expect(icon, `${kind}:${entry.id}`).toBeDefined()
        expect(icon!.validate(), entry.id).toEqual([])
        expect(icon!.paths.length, entry.id).toBeGreaterThan(0)
      }
    }
  })

  it('gives each item distinct art and keeps all weapon families and tiers recognizable', () => {
    const artwork = itemRegistry.all().map((item) => JSON.stringify(iconRegistry.get(`item:${item.id}`)!.paths))
    expect(new Set(artwork).size).toBe(itemRegistry.all().length)
    for (let tier = 0; tier < 8; tier++) {
      const families = ['weapon_melee', 'weapon_ballistic', 'weapon_tech', 'weapon_energy_sword']
        .map((stem) => iconRegistry.get(`item:${stem}_t${tier}`)!)
      expect(new Set(families.map((icon) => icon.family)).size).toBe(4)
    }
    expect(iconRegistry.get('item:medicine_t0')!.family).not.toBe(iconRegistry.get('item:overclock_t0')!.family)
    expect(iconRegistry.get('item:overclock_t0')!.family).not.toBe(iconRegistry.get('item:aegis_t0')!.family)
  })

  it('distinguishes gathering from production and depicts enemies rather than legacy training tracks', () => {
    const ore = iconRegistry.get('item:ore_t0')!
    const extraction = iconRegistry.get('activity:extract_ore_t0')!
    const purchase = iconRegistry.get('activity:visit_market_t0')!
    expect(extraction.family).toBe(ore.family)
    expect(extraction.paths).not.toEqual(ore.paths)
    expect(extraction.paths).not.toEqual(purchase.paths)
    expect(iconRegistry.get('activity:combat_close_quarters_t0')!.paths)
      .toEqual(iconRegistry.get('activity:battle_enemy_ballistic_t0')!.paths)
    expect(iconRegistry.get('activity:battle_enemy_bulwark_t0')!.family)
      .not.toBe(iconRegistry.get('activity:battle_enemy_ballistic_t0')!.family)
  })

  it('rejects malformed artwork instead of producing invisible or off-grid icons', () => {
    expect(() => new PixelArtIcon('bad', 'Bad', 'test', ['....'])).toThrow(/invalid 16x16 sprite/)
    expect(() => new PixelArtIcon('bad', 'Bad', 'test', ['unknown'])).toThrow(/invalid 16x16 sprite/)
    expect(() => new PixelArtIcon('bad', 'Bad', 'test', ['m'.repeat(17)])).toThrow(/invalid 16x16 sprite/)
    expect(() => new PixelArtIcon('bad', 'Bad', 'test', ['m'], {}, 8)).toThrow(/invalid artwork tier/)
    expect(() => new PixelArtIcon('bad', 'Bad', 'test', ['m'], { m: 'invalid' })).toThrow(/invalid pixel palette/)
  })
})
