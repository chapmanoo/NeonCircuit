import { describe, expect, it } from 'vitest'
import { activityRegistry } from './activities'
import { sceneDirector } from './scenes'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { PixelAnimation } from '../domain/PixelAnimation'
import { createInitialState } from '../engine/progression'

describe('action scenes', () => {
  it('resolves an animated scene for idle, every skill activity and every combat style', () => {
    const state = createInitialState()
    expect(sceneDirector.resolve(null, state).verb).toBe('waiting for a job')
    for (const activity of activityRegistry.all()) {
      const scene = sceneDirector.resolve(activity, state)
      expect(scene.animation.frames.length).toBeGreaterThan(1)
    }
    const encounter = activityRegistry.all().find((activity) => activity instanceof CombatActivityDefinition)!
    const verbs = (['weapon_melee_t0', 'weapon_ballistic_t0', 'weapon_tech_t0'] as const).map((weapon) =>
      sceneDirector.resolve(encounter, { ...state, equipment: { weapon } }).verb)
    expect(new Set(verbs).size).toBe(3)
  })

  it('rejects animations that cannot loop or whose frames differ in size', () => {
    const palette = { a: '#ffffff' }
    expect(() => new PixelAnimation('anim_single', 'Single', [['a']], palette)).toThrow(/at least two frames/)
    expect(() => new PixelAnimation('anim_mismatch', 'Mismatch', [['a'], ['aa']], palette)).toThrow(/size differs/)
    expect(new PixelAnimation('anim_ok', 'Ok', [['a'], ['a']], palette, 100).cycleMs).toBe(200)
  })
})
