import { describe, expect, it } from 'vitest'
import { activities } from '../content/activities'
import { skillRegistry } from '../content/skills'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { CombatSimulation } from '../domain/CombatSimulation'
import { ActivityModifiers } from '../domain/ActivityModifiers'
import { ActivityRequirements } from '../domain/ActivityRequirements'
import { createInitialState, processElapsed, upgradePlayerState } from './progression'
import { enemyRegistry } from '../content/combat'

describe('complete skill progression', () => {
  it('actually completes every max-level activity with a prepared, valid loadout', () => {
    const modifiers = new ActivityModifiers()
    for (const definition of skillRegistry.all().filter((skill) => skill.category !== 'passive')) {
      const endgame = Object.values(activities).filter((activity) =>
        activity.skillId === definition.id && activity.requiredLevel === definition.maximumLevel)
      expect(endgame.length, definition.name).toBeGreaterThan(0)
      for (const activity of endgame) {
        const state = createInitialState(0)
        for (const skill of Object.values(state.skills)) skill.level = 99
        state.credits = 100000
        state.inventoryCapacity = 5000
        state.equipment = { utility: 'workstation_t7', body: 'armour_t7', implant: 'implant_t7', cyberdeck: 'deck_t7', drone: 'drone_t7' }
        const enemyStyle = activity instanceof CombatActivityDefinition ? enemyRegistry.get(activity.enemyId)!.style : 'ballistic'
        const style = enemyStyle === 'melee' ? 'tech' : enemyStyle === 'tech' ? 'ballistic' : 'melee'
        state.equipment.weapon = `weapon_${style === 'ballistic' ? 'ballistic' : style === 'tech' ? 'tech' : 'melee'}_t7`
        for (const input of activity.inputs) state.inventory[input.itemId] = input.quantity * 100
        state.inventory.medicine_t7 = 10
        state.inventory.ammo_t7 = 100
        state.inventory.energy_t7 = 100
        state.combat!.healingItemId = 'medicine_t7'
        state.activeActivityId = null
        expect(new CombatSimulation().rest(state).success).toBe(true)
        state.activeActivityId = activity.id
        expect(new ActivityRequirements().check(activity, state).reason, activity.id).toBe('none')
        const duration = modifiers.resolveDuration(activity, state).durationMs
        const elapsed = duration * (activity instanceof CombatActivityDefinition ? 30 : 1)
        const summary = processElapsed(state, elapsed, () => 0, elapsed)
        expect(summary.actionsCompleted, activity.id).toBeGreaterThan(0)
        for (const drop of activity.guaranteedDrops) expect(summary.itemsAcquired[drop.itemId], activity.id).toBeGreaterThanOrEqual(drop.quantity)
        for (const input of activity.inputs) expect(summary.itemsConsumed[input.itemId], activity.id).toBeGreaterThanOrEqual(input.quantity)
        expect(state.skills[definition.id].level).toBe(definition.maximumLevel)
        expect(state.skills[definition.id].experience).toBe(0)
        const restored = upgradePlayerState(JSON.parse(JSON.stringify(state)))
        const restoredCore = { ...restored }
        delete restoredCore.factionState
        const stateCore = { ...state }
        delete stateCore.factionState
        expect(restoredCore).toEqual(stateCore)
      }
    }
  })

  it('preserves varied random combat outcomes across arbitrary online time slices', () => {
    const rng = () => {
      let seed = 123
      return () => {
        seed = (seed * 1664525 + 1013904223) >>> 0
        return seed / 4294967296
      }
    }
    const online = createInitialState(0)
    online.activeActivityId = 'combat_ballistics_t0'
    online.equipment = { weapon: 'weapon_ballistic_t0', body: 'armour_t0' }
    online.inventory = { ammo_t0: 1000, medicine_t0: 100, overclock_t0: 3 }
    online.inventoryCapacity = 5000
    online.combat!.healingItemId = 'medicine_t0'
    online.combat!.pharmaceuticalId = 'overclock_t0'
    online.weaponState = { itemId: 'weapon_ballistic_t0', ammunition: 20, charges: 0 }
    const offline = structuredClone(online)
    const onlineRng = rng()
    for (let now = 0; now < 245000;) {
      const step = Math.min(137, 245000 - now)
      now += step
      processElapsed(online, step, onlineRng, now)
    }
    const summary = processElapsed(offline, 245000, rng(), 245000)
    expect(summary.itemsConsumed.overclock_t0).toBe(3)
    expect(summary.actionsCompleted).toBeGreaterThan(0)
    expect(online).toEqual(offline)
  })

  it('preserves both partial combat clocks through a real JSON save round trip', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'combat_close_quarters_t0'
    processElapsed(state, 1700, () => 0.42, 1700)
    const restored = upgradePlayerState(JSON.parse(JSON.stringify(state)))
    processElapsed(state, 9000, () => 0.42, 10700)
    processElapsed(restored, 9000, () => 0.42, 10700)
    expect(restored).toEqual(state)
  })
})
