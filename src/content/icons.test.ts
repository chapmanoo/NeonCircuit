import { describe, expect, it } from 'vitest'
import { itemRegistry } from './items'
import { activityRegistry } from './activities'
import { skillRegistry } from './skills'
import { iconRegistry } from './icons'
import { PixelArtIcon } from '../domain/PixelArtIcon'

describe('pixel artwork coverage', () => {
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
    const purchase = iconRegistry.get('activity:buy_ore_t0')!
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
