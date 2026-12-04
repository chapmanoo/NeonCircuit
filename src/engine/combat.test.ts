import { describe, expect, it } from 'vitest'
import { combatActivities, encounterActivities } from '../content/combat'
import { CombatSimulation } from '../domain/CombatSimulation'
import { createInitialState, processElapsed, upgradePlayerState } from './progression'
import { EquipmentItem } from '../domain/EquipmentItem'
import { Equipment } from '../domain/Equipment'
import { WeaponLoadout } from '../domain/WeaponLoadout'
import { CombatRules } from '../domain/CombatRules'
import { progressionLevels } from '../content/progressionContent'
import { SkillProgression } from '../domain/SkillProgression'
import { FactionNetwork } from '../domain/FactionNetwork'
import { ActivityRequirements } from '../domain/ActivityRequirements'

const activity = (skill: string) => combatActivities.find((entry) => entry.skillId === skill && entry.requiredLevel === 1)!
const start = (skill = 'close_quarters') => {
  const state = createInitialState(0)
  state.activeActivityId = activity(skill).id
  state.activityProgressMs = 0
  return state
}
const seededRng = () => {
  let seed = 123
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
}

describe('combat', () => {
  it.each([
    ['enemy_melee_t1', 'tech_warfare'],
    ['enemy_tech_t1', 'ballistics'],
    ['enemy_ballistic_t1', 'close_quarters'],
    ['enemy_bulwark_t1', 'close_quarters'],
  ])('gates %s by its counter skill %s, independently of the weapon', (enemyId, skillId) => {
    const state = createInitialState(0)
    state.equipment = { weapon: 'weapon_melee_t0' }
    state.skills[skillId].level = 10
    const encounter = encounterActivities.find((entry) => entry.enemyId === enemyId)!
    expect(encounter.unlockSkillId).toBe(skillId)
    expect(new ActivityRequirements().check(encounter, state).reason).toBe('none')
    state.skills[skillId].level = 9
    expect(new ActivityRequirements().check(encounter, state).message).toContain(`level ${encounter.requiredLevel}`)
  })

  it('still awards XP to the equipped weapon skill when another skill unlocks the target', () => {
    const state = createInitialState(0)
    state.skills.ballistics.level = 10
    state.equipment = { weapon: 'weapon_melee_t0' }
    state.activeActivityId = 'battle_enemy_tech_t1'
    const summary = processElapsed(state, 2000, () => 0, 2000)
    expect(summary.skillExperienceGained?.close_quarters).toBeGreaterThan(0)
    expect(summary.skillExperienceGained?.ballistics ?? 0).toBe(0)
  })

  it.each([1, 10, 50, 98])('scales the combat boost conservatively at level %i', (level) => {
    const state = start()
    state.skills.defence.level = level
    state.skills.vitality.level = level
    const required = SkillProgression.experienceRequired(level)
    const summary = new CombatSimulation().awardBoostExperience(state)
    const award = Math.max(1, Math.floor(required / 100))
    expect(summary.skillExperienceGained).toEqual({ defence: award, vitality: award })
    expect(award / required).toBeLessThan(0.05)
    expect(state.skills.defence.experience).toBe(award)
    expect(state.skills.vitality.experience).toBe(award)
  })

  it('uses type-specific defence to reduce hit probability without changing successful-hit power', () => {
    expect(CombatRules.hitChance(0.8, 100, 100, 'neutral')).toBeCloseTo(0.4)
    expect(CombatRules.hitChance(0.8, 100, 200, 'neutral')).toBeLessThan(0.4)
    expect(CombatRules.hitChance(0.8, 200, 100, 'neutral')).toBeGreaterThan(0.4)
    expect(CombatRules.hitChance(0.8, 100, 100, 'advantage')).toBeGreaterThan(0.4)
  })

  it('applies signed flat armour after critical power, and never awards negative damage', () => {
    expect(CombatRules.damage(10, 1, 4, 0, false)).toBe(6)
    expect(CombatRules.damage(10, 1, -4, 0, false)).toBe(14)
    expect(CombatRules.damage(10, 1, 4, 0, true)).toBe(16)
    expect(CombatRules.damage(10, 1, 50, 0, true)).toBe(0)
    expect(CombatRules.effectiveArmour(20, 50)).toBe(10)
    expect(CombatRules.effectiveArmour(-20, 50)).toBe(-20)
    expect(CombatRules.expectedDamage(2, 4, 1, 3, 0)).toBeCloseTo(0.6)
  })

  it('awards no damage XP for an armoured zero-damage hit, but lets critical power penetrate', () => {
    const blocked = start('defence')
    const rolls = [0, 0, 0.5]
    const result = processElapsed(blocked, 2500, () => rolls.shift()!, 2500)
    expect(blocked.combat!.enemyHealth).toBe(18)
    expect(result.skillExperienceGained?.close_quarters ?? 0).toBe(0)
    expect(result.skillExperienceGained?.vitality ?? 0).toBe(0)
    const critical = start('defence')
    const criticalResult = processElapsed(critical, 2500, () => 0, 2500)
    expect(critical.combat!.enemyHealth).toBe(17)
    expect(criticalResult.skillExperienceGained!.close_quarters).toBe(2)
  })

  it('turns heavy-sword armour advantages into more actual bulwark victories than a precision blade', () => {
    const heavy = createInitialState(0)
    for (const skill of Object.values(heavy.skills)) skill.level = 99
    heavy.activeActivityId = 'battle_enemy_bulwark_t7'
    heavy.equipment = { weapon: 'weapon_energy_sword_t7', body: 'armour_t7', implant: 'implant_t7' }
    heavy.inventoryCapacity = 5000
    heavy.inventory = { weapon_energy_sword_t7: 100, medicine_t7: 1000 }
    heavy.combat!.healingItemId = 'medicine_t7'
    heavy.combat!.healingThresholdPercent = 80
    heavy.combat!.health = new CombatSimulation().maximumHealth(heavy)
    const light = structuredClone(heavy)
    light.equipment!.weapon = 'weapon_melee_t7'
    const heavyResult = processElapsed(heavy, 600000, seededRng(), 600000)
    const lightResult = processElapsed(light, 600000, seededRng(), 600000)
    expect(heavyResult.interruption).toBe('none')
    expect(lightResult.interruption).toBe('none')
    expect(heavyResult.actionsCompleted).toBeGreaterThanOrEqual(4)
    expect(heavyResult.actionsCompleted).toBeGreaterThan(lightResult.actionsCompleted * 1.5)
  })

  it.each(['weapon_melee', 'weapon_tech', 'weapon_energy_sword'])('preserves %s cadence and dose boundaries across arbitrary slices', (weapon) => {
    const online = createInitialState(0)
    for (const skill of Object.values(online.skills)) skill.level = 40
    online.activeActivityId = 'battle_enemy_bulwark_t3'
    online.equipment = { weapon: `${weapon}_t3`, body: 'armour_t3', implant: 'implant_t3' }
    online.inventoryCapacity = 5000
    online.inventory = { energy_t3: 500, weapon_energy_sword_t3: 20, medicine_t3: 100, overclock_t3: 2 }
    online.combat!.health = new CombatSimulation().maximumHealth(online)
    online.combat!.healingItemId = 'medicine_t3'
    online.combat!.pharmaceuticalId = 'overclock_t3'
    online.combat!.activePharmaceutical = { itemId: 'overclock_t3', expiresAt: 1777 }
    new FactionNetwork(online).refresh(0)
    const offline = structuredClone(online)
    const rng = seededRng()
    for (let now = 0; now < 80000;) {
      const step = Math.min(137, 80000 - now)
      now += step
      processElapsed(online, step, rng, now)
    }
    processElapsed(offline, 80000, seededRng(), 80000)
    expect(online).toEqual(offline)
    expect(upgradePlayerState(JSON.parse(JSON.stringify(offline)))).toEqual(offline)
  })

  it('gives every weapon family a preferred same-tier matchup across the complete ladder', () => {
    const roles = [
      { weapon: 'weapon_melee', target: 'ballistic' },
      { weapon: 'weapon_ballistic', target: 'tech' },
      { weapon: 'weapon_tech', target: 'melee' },
      { weapon: 'weapon_energy_sword', target: 'bulwark' },
    ]
    for (const [tier, level] of progressionLevels.entries()) {
      const state = createInitialState(0)
      for (const skill of Object.values(state.skills)) skill.level = level
      for (const role of roles) {
        const encounter = encounterActivities.find((entry) => entry.enemyId === `enemy_${role.target}_t${tier}`)!
        const damageRates = roles.map((candidate) => {
          state.equipment!.weapon = `${candidate.weapon}_t${tier}`
          return { weapon: candidate.weapon, rate: new CombatSimulation().predict(encounter, state).damagePerSecond }
        })
        const preferred = damageRates.find((entry) => entry.weapon === role.weapon)!
        for (const other of damageRates.filter((entry) => entry.weapon !== role.weapon)) {
          expect(preferred.rate, `${role.weapon} tier ${tier} vs ${role.target}, rival ${other.weapon}`).toBeGreaterThan(other.rate * 1.08)
        }
      }
    }
  })
  it('validates combat statistics even on weapons without duration modifiers', () => {
    const weapon = new EquipmentItem('invalid_weapon', 'Invalid Weapon', '', 'common', 1, 'weapon', [], [],
      { minimumDamage: 10, maximumDamage: 1, accuracy: 2, maximumHealth: Number.NaN })
    expect(weapon.validate()).toEqual([
      'invalid_weapon: invalid combat statistic',
      'invalid_weapon: accuracy must not exceed 1',
      'invalid_weapon: invalid equipment damage range',
    ])
  })
  it('awards damage experience immediately, but mastery and loot only on victory', () => {
    const state = start()
    state.equipment!.body = 'armour_t0'
    const early = processElapsed(state, 2500, () => 0, 2500)
    expect(early.actionsCompleted).toBe(0)
    expect(state.pets!.ownedIds).not.toContain('black_slime')
    expect(state.skills.close_quarters.experience).toBe(8)
    expect(state.activityMastery?.[activity('close_quarters').id]).toBeUndefined()
    expect(state.inventory.scrap_metal).toBeUndefined()
    const later = processElapsed(state, 10000, () => 0, 12500)
    expect(later.actionsCompleted).toBe(1)
    expect(later.petsAcquired).toContain('black_slime')
    expect(state.inventory.scrap_metal).toBe(1)
    expect(state.inventory.intel_t0).toBe(1)
    expect(state.activityMastery?.[activity('close_quarters').id]).toBeGreaterThan(0)
    expect(state.skills.defence.experience).toBeGreaterThan(0)
    expect(state.skills.vitality.experience).toBeGreaterThan(0)
  })

  it('stops on defeat and offers a free idle rest', () => {
    const state = start()
    state.combat!.health = 1
    const result = processElapsed(state, 3000, () => 0, 3000)
    expect(result.interruption).toBe('combat-defeat')
    expect(state.activeActivityId).toBeNull()
    expect(state.activityStopReason).toBe('combat')
    expect(state.combat!.defeats).toBe(1)
    expect(state.combat!.enemyId).toBeNull()
    expect(new CombatSimulation().rest(state).success).toBe(true)
    expect(state.combat!.health).toBe(100)
  })

  it('records target and supply breakdowns through combat and save restoration', () => {
    const state = start('ballistics')
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.inventory = { ammo_t0: 30, medicine_t0: 3, overclock_t0: 1 }
    state.combat!.health = 50
    state.combat!.healingItemId = 'medicine_t0'
    state.combat!.pharmaceuticalId = 'overclock_t0'
    const summary = processElapsed(state, 30000, () => 0, 30000)
    expect(state.combat!.enemyDefeats!['enemy_tech_t0']).toBeGreaterThan(0)
    expect(state.combat!.consumablesUsed!.ammo_t0).toBe(summary.itemsConsumed.ammo_t0)
    expect(state.combat!.consumablesUsed!.medicine_t0).toBe(summary.itemsConsumed.medicine_t0)
    expect(state.combat!.consumablesUsed!.overclock_t0).toBe(1)
    expect(state.performance!.itemsConsumed.ammo_t0).toBe(summary.itemsConsumed.ammo_t0)
    expect(state.performance!.itemsConsumed.medicine_t0).toBe(summary.itemsConsumed.medicine_t0)
    expect(state.performance!.combat.damageDealt).toBeGreaterThan(0)
    expect(state.performance!.combat.damageTaken).toBeGreaterThan(0)
    expect(state.performance!.combat.damageHealed).toBeGreaterThan(0)
    expect(state.performance!.combat.hits).toBeGreaterThan(0)
    expect(state.performance!.combat.criticalHits).toBe(state.performance!.combat.hits)
    expect(upgradePlayerState(JSON.parse(JSON.stringify(state))).combat!.consumablesUsed).toEqual(state.combat!.consumablesUsed)
  })

  it('tracks dodges separately from mitigation and counts only actual recovery', () => {
    const state = start()
    processElapsed(state, 3000, () => 1, 3000)
    expect(state.performance!.combat.dodges).toBe(1)
    expect(state.performance!.combat.damageDodged).toBeGreaterThan(0)
    expect(state.performance!.combat.damageMitigated).toBe(0)
    expect(state.performance!.combat.damageTaken).toBe(0)
    state.activeActivityId = null
    state.combat!.health = 90
    expect(new CombatSimulation().rest(state, 3000).success).toBe(true)
    expect(state.performance!.combat.damageHealed).toBe(10)
    expect(state.performance!.combat.rests).toBe(1)
  })

  it('starts detailed counts at zero for legacy saves and rejects corrupted counts', () => {
    const state = start()
    state.combat!.victories = 7
    state.combat!.defeats = 2
    delete state.combat!.enemyDefeats
    delete state.combat!.consumablesUsed
    const restored = upgradePlayerState(state)
    expect(restored.combat!.victories).toBe(7)
    expect(restored.combat!.defeats).toBe(2)
    expect(restored.combat!.enemyDefeats).toEqual({})
    expect(restored.combat!.consumablesUsed).toEqual({})
    restored.combat!.enemyDefeats = { enemy_tech_t0: -1 }
    expect(() => upgradePlayerState(restored)).toThrow('Invalid saved combat tracker')
  })

  it('puts free rest on a cooldown and never wastes it at full health', () => {
    const state = start()
    state.activeActivityId = null
    const combat = new CombatSimulation()
    expect(combat.rest(state, 0).success).toBe(false)
    state.combat!.health = 10
    expect(combat.rest(state, 0).success).toBe(true)
    state.combat!.health = 10
    expect(combat.rest(state, CombatSimulation.restCooldownMs - 1).message).toMatch(/rest again in 1 min/)
    expect(state.combat!.health).toBe(10)
    expect(combat.rest(state, CombatSimulation.restCooldownMs).success).toBe(true)
    expect(state.combat!.health).toBe(100)
  })

  it('uses only explicitly selected medicine after a nonlethal hit', () => {
    const state = start()
    state.combat!.health = 50
    state.inventory.medicine_t0 = 1
    processElapsed(state, 3000, () => 0, 3000)
    expect(state.inventory.medicine_t0).toBe(1)
    state.combat!.healingItemId = 'medicine_t0'
    const summary = processElapsed(state, 3000, () => 0, 6000)
    expect(summary.itemsConsumed.medicine_t0).toBe(1)
    expect(state.combat!.health).toBeGreaterThan(50)
  })

  it('uses selected medicine before a potentially lethal attack', () => {
    const state = start()
    state.combat!.health = 1
    state.combat!.healingItemId = 'medicine_t0'
    state.inventory.medicine_t0 = 3
    const summary = processElapsed(state, 3000, () => 0, 3000)
    expect(state.combat!.health).toBeGreaterThan(0)
    expect(summary.itemsConsumed.medicine_t0).toBe(3)
    expect(summary.interruption).not.toBe('combat-defeat')
  })

  it('rests idle when selected medicine runs out at low health, including offline time', () => {
    const online = start()
    online.combat!.health = 40
    online.combat!.healingItemId = 'medicine_t0'
    online.skills.crypto_mining.level = 99
    const offline = structuredClone(online)
    for (let now = 1000; now <= 34000; now += 1000) processElapsed(online, 1000, () => 0, now)
    const summary = processElapsed(offline, 34000, () => 0, 34000)
    expect(offline).toEqual(online)
    expect(summary.interruption).toBe('resources-depleted')
    expect(summary.currencyGained).toBe(0)
    expect(offline.activeActivityId).toBeNull()
    expect(offline.activityStopReason).toBe('combat')
    expect(offline.combat!.health).toBe(40)
  })

  it('rests idle when ammunition runs out during combat', () => {
    const state = start('ballistics')
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.inventory.ammo_t0 = 1
    const result = processElapsed(state, 35000, () => 0.5, 35000)
    expect(result.interruption).toBe('resources-depleted')
    expect(result.itemsConsumed.ammo_t0).toBe(1)
    expect(state.inventory.ammo_t0).toBeUndefined()
    expect(state.activeActivityId).toBeNull()
    expect(state.activityStopReason).toBe('combat')
    expect(result.currencyGained).toBe(0)
    expect(state.combat!.enemyId).toBeNull()
  })

  it('preserves partial encounters and attack clocks across offline and online slices', () => {
    const a = start()
    const b = structuredClone(a)
    processElapsed(a, 13000, () => 0.42, 13000)
    for (let time = 1000; time <= 13000; time += 1000) processElapsed(b, 1000, () => 0.42, time)
    expect(b).toEqual(a)
  })

  it('upgrades legacy saves without losing balances or progress', () => {
    const state = start()
    delete state.combat
    state.inventory.scrap_metal = 12
    state.credits = 123
    state.activityProgressMs = 777
    const upgraded = upgradePlayerState(state)
    expect(upgraded.inventory.scrap_metal).toBe(12)
    expect(upgraded.credits).toBe(123)
    expect(upgraded.activityProgressMs).toBe(777)
    expect(upgraded.combat?.health).toBe(100)
  })

  it('rejects corrupted combat clocks rather than silently losing elapsed time', () => {
    const state = start()
    state.combat!.enemyAttackProgressMs = Number.NaN
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved combat statistics')
    state.combat!.enemyAttackProgressMs = 0
    state.combat!.healingItemId = 'scrap_metal'
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved medical supply')
  })

  it('uses equipped weapon stats and derives XP from its style, even on a legacy encounter', () => {
    const state = start()
    const combat = new CombatSimulation()
    const baseline = combat.predict(activity('close_quarters'), state)
    state.inventory.weapon_melee_t0 = 1
    expect(combat.predict(activity('close_quarters'), state).maximumDamage).toBe(baseline.maximumDamage)
    state.equipment!.weapon = 'weapon_melee_t0'
    expect(combat.predict(activity('close_quarters'), state).maximumDamage).toBeGreaterThan(baseline.maximumDamage)
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.inventory.ammo_t0 = 20
    expect(combat.weaponMatches(activity('close_quarters'), state)).toBe(true)
    const result = processElapsed(state, 2500, () => 0, 2500)
    expect(result.skillExperienceGained?.ballistics).toBeGreaterThan(0)
    expect(state.skills.close_quarters.experience).toBe(0)
  })

  it('consumes tech energy on attacks and does not award a partial encounter', () => {
    const state = start('tech_warfare')
    state.equipment!.weapon = 'weapon_tech_t0'
    state.inventory.energy_t0 = 1
    const result = processElapsed(state, 3000, () => 0.9, 3000)
    expect(result.itemsConsumed.energy_t0).toBe(1)
    expect(result.actionsCompleted).toBe(0)
    expect(result.interruption).toBe('resources-depleted')
    expect(state.skills.tech_warfare.experience).toBe(0)
  })

  it('requires idle to rest and preserves health when an encounter is reset', () => {
    const state = start()
    state.combat!.health = 27
    const combat = new CombatSimulation()
    expect(combat.rest(state).success).toBe(false)
    processElapsed(state, 1000, () => 0, 1000)
    combat.resetEncounter(state)
    expect(state.combat!.health).toBe(27)
    expect(state.combat!.enemyId).toBeNull()
    expect(state.activityProgressMs).toBe(0)
  })

  it('stops combat on supply depletion rather than mining through the offline cap', () => {
    const state = start('ballistics')
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.inventory.ammo_t0 = 1
    const result = processElapsed(state, 48 * 60 * 60 * 1000, () => 0.9)
    expect(result.simulatedMs).toBe(2500)
    expect(result.itemsConsumed.ammo_t0).toBe(1)
    expect(state.activeActivityId).toBeNull()
    expect(state.activityStopReason).toBe('combat')
  })

  it.each(['defence', 'vitality'])('trains %s through real encounters', (skill) => {
    const state = start(skill)
    state.equipment!.body = 'armour_t0'
    processElapsed(state, 25000, () => 0, 25000)
    expect(state.skills[skill].experience).toBeGreaterThan(0)
  })

  it('applies equipped armour and implant, not inventory copies', () => {
    const state = start()
    const simulator = new CombatSimulation()
    const baseline = simulator.predict(activity('close_quarters'), state)
    state.inventory.armour_t0 = 1
    state.inventory.implant_t0 = 1
    expect(simulator.maximumHealth(state)).toBe(100)
    expect(simulator.predict(activity('close_quarters'), state).enemyMaximumDamage).toBe(baseline.enemyMaximumDamage)
    state.equipment!.body = 'armour_t0'
    state.equipment!.implant = 'implant_t0'
    expect(simulator.maximumHealth(state)).toBe(115)
    expect(simulator.predict(activity('close_quarters'), state).enemyMaximumDamage).toBeLessThan(baseline.enemyMaximumDamage)
    expect(simulator.predict(activity('close_quarters'), state).enemyAccuracy).toBeLessThan(baseline.enemyAccuracy)
  })

  it('grants more XP for higher actual damage and caps overkill at remaining enemy HP', () => {
    const weak = start()
    const strong = start()
    strong.equipment!.weapon = 'weapon_melee_t0'
    const weakResult = processElapsed(weak, 2500, () => 0.5, 2500)
    const strongResult = processElapsed(strong, 2500, () => 0.5, 2500)
    expect(strongResult.skillExperienceGained!.close_quarters).toBeGreaterThan(weakResult.skillExperienceGained!.close_quarters)
    const enemyHealth = strong.combat!.enemyHealth
    strong.combat!.enemyHealth = 1
    const finishing = processElapsed(strong, 2500, () => 0.5, 5000)
    expect(enemyHealth).toBeGreaterThan(1)
    expect(finishing.skillExperienceGained!.close_quarters).toBe(2)
  })

  it('awards Defence XP for combat exposure even when the hit is lethal', () => {
    const state = start()
    state.combat!.health = 1
    const result = processElapsed(state, 3000, () => 0.5, 3000)
    expect(result.interruption).toBe('combat-defeat')
    expect(result.skillExperienceGained?.defence).toBeGreaterThan(0)
  })

  it('makes low-tier Overclock improve victories and Aegis reduce healing demand', () => {
    const run = (pharmaceutical: 'overclock_t0' | 'aegis_t0' | null) => {
      const state = createInitialState(0)
      state.activeActivityId = 'battle_enemy_ballistic_t0'
      state.equipment = { weapon: 'weapon_melee_t0', body: 'armour_t0', implant: 'implant_t0' }
      state.inventoryCapacity = 5000
      state.inventory = {
        medicine_t0: 1000,
        overclock_t0: 100,
        aegis_t0: 100,
        intel_t0: 1000,
        scrap_metal: 1000,
      }
      state.combat!.health = new CombatSimulation().maximumHealth(state)
      state.combat!.healingItemId = 'medicine_t0'
      state.combat!.healingThresholdPercent = 80
      state.combat!.pharmaceuticalId = pharmaceutical
      return processElapsed(state, 10 * 60_000, seededRng(), 10 * 60_000)
    }

    const unboosted = run(null)
    const overclock = run('overclock_t0')
    const aegis = run('aegis_t0')
    expect(overclock.actionsCompleted).toBeGreaterThanOrEqual(unboosted.actionsCompleted * 1.1)
    expect(aegis.actionsCompleted).toBe(unboosted.actionsCompleted)
    expect(aegis.itemsConsumed.medicine_t0).toBeLessThan((unboosted.itemsConsumed.medicine_t0 ?? 0) / 2)
  })

  it('heals at the configured threshold and recovers only when selected healing is required', () => {
    const state = start()
    state.combat!.health = 60
    state.combat!.healingThresholdPercent = 70
    state.combat!.healingItemId = 'medicine_t0'
    state.inventory.medicine_t0 = 1
    processElapsed(state, 1000, () => 0, 1000)
    expect(state.combat!.health).toBe(80)
    expect(state.activeActivityId).toBe(activity('close_quarters').id)
    state.combat!.health = 70
    const depleted = processElapsed(state, 30000, () => 0, 31000)
    expect(depleted.interruption).toBe('resources-depleted')
    expect(state.activeActivityId).toBeNull()
    expect(state.activityStopReason).toBe('combat')
  })

  it('renews pharmaceuticals exactly on expiry and continues fighting when they run out', () => {
    const state = start()
    state.inventoryCapacity = 5000
    state.equipment!.body = 'armour_t7'
    state.combat!.pharmaceuticalId = 'overclock_t0'
    state.inventory.overclock_t0 = 2
    const first = processElapsed(state, 119999, () => 0, 119999)
    expect(first.itemsConsumed.overclock_t0).toBe(1)
    expect(state.combat!.activePharmaceutical?.expiresAt).toBe(120000)
    const renewal = processElapsed(state, 1, () => 0, 120000)
    expect(renewal.itemsConsumed.overclock_t0).toBe(1)
    expect(state.combat!.activePharmaceutical?.expiresAt).toBe(240000)
    const exhausted = processElapsed(state, 120000, () => 0, 240000)
    expect(exhausted.interruption).toBe('none')
    expect(state.combat!.activePharmaceutical).toBeNull()
    expect(state.activeActivityId).toBe(activity('close_quarters').id)
  })

  it('expires saved doses while idle or mining without renewing them', () => {
    for (const activeActivityId of [null, 'relay_chain']) {
      const state = start()
      state.activeActivityId = activeActivityId
      state.combat!.pharmaceuticalId = 'overclock_t0'
      state.combat!.activePharmaceutical = { itemId: 'overclock_t0', expiresAt: 1000 }
      state.inventory.overclock_t0 = 10
      const restored = upgradePlayerState(JSON.parse(JSON.stringify(state)))
      processElapsed(restored, 2000, () => 0, 2000)
      expect(restored.combat!.activePharmaceutical).toBeNull()
      expect(restored.inventory.overclock_t0).toBe(10)
    }
  })

  it('does not stack or reset an active dose when the selected pharmaceutical changes', () => {
    const state = start()
    state.combat!.activePharmaceutical = { itemId: 'overclock_t0', expiresAt: 1000 }
    state.combat!.pharmaceuticalId = 'aegis_t0'
    state.inventory.aegis_t0 = 1
    processElapsed(state, 999, () => 0, 999)
    expect(state.combat!.activePharmaceutical?.itemId).toBe('overclock_t0')
    expect(state.inventory.aegis_t0).toBe(1)
    processElapsed(state, 1, () => 0, 1000)
    expect(state.combat!.activePharmaceutical?.itemId).toBe('aegis_t0')
    expect(state.inventory.aegis_t0).toBeUndefined()
  })

  it('reloads identical inventory ammunition after a loaded magazine and conserves unused rounds on unequip', () => {
    const state = start()
    state.inventoryCapacity = 5000
    state.equipment = { weapon: 'weapon_ballistic_t0', body: 'armour_t7' }
    state.weaponState = { itemId: 'weapon_ballistic_t0', ammunition: 20, charges: 0 }
    state.inventory.ammo_t0 = 1000
    const result = processElapsed(state, 52500, () => 0, 52500)
    expect(result.itemsConsumed.ammo_t0).toBe(21)
    expect(state.inventory.ammo_t0).toBe(980)
    expect(state.weaponState.ammunition).toBe(19)
    expect(new Equipment(state).unequip('weapon').success).toBe(true)
    expect(state.inventory.ammo_t0).toBe(999)
    expect(state.weaponState).toBeNull()
  })

  it('keeps a failed weapon unequip atomic when returning its loaded rounds exceeds storage', () => {
    const state = start()
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.weaponState = { itemId: 'weapon_ballistic_t0', ammunition: 10, charges: 0 }
    state.inventoryCapacity = 1
    const original = structuredClone(state)
    expect(new Equipment(state).unequip('weapon').success).toBe(false)
    expect(state).toEqual(original)
  })

  it('reserves loot space freed by a required reload without consuming supplies during eligibility checks', () => {
    const state = start()
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.inventoryCapacity = 2
    state.inventory = { scrap_metal: 98, ammo_t0: 1 }
    const result = processElapsed(state, 2500, () => 0, 2500)
    expect(result.itemsConsumed.ammo_t0).toBe(1)
    expect(state.skills.ballistics.experience).toBeGreaterThan(0)
    expect(result.interruption).toBe('resources-depleted')
  })

  it('rejects invalid saved magazine, dose and outcome state instead of silently restoring it', () => {
    const state = start()
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.weaponState = { itemId: 'weapon_ballistic_t0', ammunition: 21, charges: 0 }
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved weapon supplies')
    state.weaponState.ammunition = 10
    state.combat!.activePharmaceutical = { itemId: 'scrap_metal', expiresAt: 1000 }
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved pharmaceutical timer')
    state.combat!.activePharmaceutical = null
    state.combat!.experienceBySkill = { unknown_skill: 1 }
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved combat outcomes')
  })

  it('expires buffs across wall-clock time excluded by the 24-hour offline cap', () => {
    const state = start()
    state.activeActivityId = 'relay_chain'
    state.combat!.pharmaceuticalId = 'overclock_t0'
    state.inventory.overclock_t0 = 10
    state.combat!.activePharmaceutical = { itemId: 'overclock_t0', expiresAt: 26 * 3600000 }
    const result = processElapsed(state, 48 * 3600000, () => 0, 48 * 3600000)
    expect(result.simulatedMs).toBe(24 * 3600000)
    expect(state.combat!.activePharmaceutical).toBeNull()
    expect(state.inventory.overclock_t0).toBe(10)
  })

  it('cycles only usable identical charged weapons, preserving depleted and partial copy metadata', () => {
    const state = start()
    state.equipment!.weapon = 'weapon_energy_sword_t0'
    state.weaponState = { itemId: 'weapon_energy_sword_t0', ammunition: 0, charges: 0 }
    state.inventory.weapon_energy_sword_t0 = 3
    state.itemCharges = { weapon_energy_sword_t0: [0, 7] }
    const result = processElapsed(state, 3500, () => 0.9, 3500)
    expect(result.itemsConsumed.weapon_energy_sword_t0).toBe(1)
    expect(state.combat!.consumablesUsed!.weapon_energy_sword_t0).toBe(1)
    expect(state.performance!.itemsConsumed.weapon_energy_sword_t0).toBe(1)
    expect(state.weaponState.charges).toBe(19)
    expect(state.itemCharges.weapon_energy_sword_t0).toEqual([0, 7])
    state.weaponState.charges = 0
    const summary = processElapsed(state, 3500, () => 0.9, 7000)
    expect(summary.itemsConsumed.weapon_energy_sword_t0).toBe(1)
    expect(state.combat!.consumablesUsed!.weapon_energy_sword_t0).toBe(2)
    expect(state.weaponState.charges).toBe(6)
    expect(state.itemCharges.weapon_energy_sword_t0).toEqual([0])
    state.weaponState.charges = 0
    state.inventory.weapon_energy_sword_t1 = 10
    state.inventory.energy_t0 = 10
    expect(new WeaponLoadout(state).available).toBe(false)
    expect(processElapsed(state, 30000, () => 0.9, 37000).interruption).toBe('resources-depleted')
    expect(state.activeActivityId).toBeNull()
    expect(state.activityStopReason).toBe('combat')
  })

  it('retains partial charges through swaps, save round trips and re-equipping', () => {
    const state = start()
    state.equipment!.weapon = 'weapon_energy_sword_t0'
    state.weaponState = { itemId: 'weapon_energy_sword_t0', ammunition: 0, charges: 4 }
    state.inventory.weapon_melee_t0 = 1
    expect(new Equipment(state).equip('weapon_melee_t0').success).toBe(true)
    expect(state.itemCharges!.weapon_energy_sword_t0).toEqual([4])
    const restored = upgradePlayerState(JSON.parse(JSON.stringify(state)))
    expect(new Equipment(restored).equip('weapon_energy_sword_t0').success).toBe(true)
    expect(restored.weaponState!.charges).toBe(4)
  })

  it('rewards appropriate endgame weapons and pharmaceuticals with measurable fight efficiency', () => {
    const encounter = encounterActivities.find((entry) => entry.enemyId === 'enemy_melee_t7')!
    const prepared = start()
    for (const skill of Object.values(prepared.skills)) skill.level = 99
    prepared.equipment = { weapon: 'weapon_tech_t7', body: 'armour_t7', implant: 'implant_t7' }
    prepared.inventory = { energy_t7: 500, medicine_t7: 500, overclock_t7: 1 }
    prepared.inventoryCapacity = 5000
    prepared.activeActivityId = encounter.id
    prepared.combat!.healingItemId = 'medicine_t7'
    prepared.combat!.healingThresholdPercent = 80
    prepared.activeActivityId = null
    new CombatSimulation().rest(prepared)
    prepared.activeActivityId = encounter.id
    const resisted = structuredClone(prepared)
    resisted.equipment!.weapon = 'weapon_melee_t7'
    const boosted = structuredClone(prepared)
    boosted.combat!.pharmaceuticalId = 'overclock_t7'
    const defensive = structuredClone(prepared)
    defensive.combat!.pharmaceuticalId = 'aegis_t7'
    defensive.inventory.aegis_t7 = 1
    const result = processElapsed(prepared, 120000, () => 0.5, 120000)
    const resistedResult = processElapsed(resisted, 120000, () => 0.5, 120000)
    const boostedResult = processElapsed(boosted, 120000, () => 0.5, 120000)
    const defendedResult = processElapsed(defensive, 120000, () => 0.5, 120000)
    expect(result.actionsCompleted).toBeGreaterThanOrEqual(2)
    expect(result.actionsCompleted).toBeGreaterThanOrEqual(resistedResult.actionsCompleted * 2)
    expect(boostedResult.actionsCompleted).toBeGreaterThan(result.actionsCompleted)
    expect(boostedResult.interruption).toBe('none')
    expect(defendedResult.itemsConsumed.medicine_t7 ?? 0).toBeLessThan(result.itemsConsumed.medicine_t7)
    const simulator = new CombatSimulation()
    const low = structuredClone(boosted)
    low.combat!.activePharmaceutical = { itemId: 'overclock_t0', expiresAt: 200000 }
    expect(simulator.predict(encounter, boosted).expectedDamage).toBeGreaterThan(simulator.predict(encounter, low).expectedDamage)
  })
})
