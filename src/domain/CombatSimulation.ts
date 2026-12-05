import { enemyRegistry } from '../content/combat'
import { itemRegistry } from '../content/items'
import { ActivityModifiers } from './ActivityModifiers'
import { CombatActivityDefinition } from './CombatActivity'
import { EquipmentItem } from './EquipmentItem'
import { HealingItem } from './HealingItem'
import { Inventory } from './Inventory'
import { SkillProgression } from './SkillProgression'
import { WeaponLoadout } from './WeaponLoadout'
import { PharmaceuticalItem } from './PharmaceuticalItem'
import { CombatRules, combatSkillIds } from './CombatRules'
import { PetCollection } from './PetCollection'
import { petRegistry } from '../content/pets'
import { skillRegistry } from '../content/skills'
import { PerformanceTracker } from './PerformanceTracker'
import type { PetCatalogue } from './PetCollection'
import type { CombatStyle } from './Enemy'
import type { CommandResult, CombatState, PlayerState, Rng, SimulationSummary } from '../engine/types'

export function initialCombatState(): CombatState {
  return { health: 100, enemyId: null, enemyHealth: 0, enemyAttackProgressMs: 0,
    healingItemId: null, defeats: 0, activityId: null, healingThresholdPercent: 50,
    pharmaceuticalId: null, activePharmaceutical: null, experienceBySkill: {}, events: [], victories: 0,
    enemyDefeats: {}, consumablesUsed: {} }
}

export class CombatSimulation {
  private readonly rng: Rng
  private readonly petCatalogue: PetCatalogue

  constructor(rng: Rng = Math.random, petCatalogue: PetCatalogue = petRegistry) {
    this.rng = rng
    this.petCatalogue = petCatalogue
  }

  resetEncounter(state: PlayerState): void {
    const combat = state.combat ??= initialCombatState()
    if (combat.activityId !== null) state.activityProgressMs = 0
    combat.enemyId = null
    combat.enemyHealth = 0
    combat.enemyAttackProgressMs = 0
    combat.activityId = null
  }

  private equipped(state: PlayerState): EquipmentItem[] {
    return Object.entries(state.equipment ?? {}).flatMap(([slot, id]) => {
      const item = itemRegistry.get(id)
      return item instanceof EquipmentItem && item.slot === slot ? [item] : []
    })
  }

  maximumHealth(state: PlayerState): number {
    return 100 + Math.max(0, (state.skills.vitality?.level ?? 1) - 1) * 2 +
      this.equipped(state).reduce((sum, item) => sum + (item.combatStats.maximumHealth ?? 0), 0)
  }

  hasReadiedHealing(state: PlayerState): boolean {
    const id = state.combat?.healingItemId
    return Boolean(id && itemRegistry.get(id) instanceof HealingItem && (state.inventory[id] ?? 0) > 0)
  }

  healthAfterAutomaticHealing(state: PlayerState): number {
    const combat = state.combat
    const maximum = this.maximumHealth(state)
    let health = Math.min(combat?.health ?? 100, maximum)
    const item = combat?.healingItemId ? itemRegistry.get(combat.healingItemId) : undefined
    if (!(item instanceof HealingItem)) return health
    const threshold = maximum * (combat?.healingThresholdPercent ?? 50) / 100
    let supplies = state.inventory[item.id] ?? 0
    while (health > 0 && health <= threshold && supplies > 0) {
      health = Math.min(maximum, health + item.healing)
      supplies--
    }
    return health
  }

  /** Real time before the operator can rest again; medkits are the intended way to recover between fights. */
  static readonly restCooldownMs = 15 * 60 * 1000

  restCooldownRemaining(state: PlayerState, now: number): number {
    return Math.max(0, (state.combat?.restReadyAt ?? 0) - now)
  }

  rest(state: PlayerState, now: number = Date.now()): CommandResult {
    if (state.activeActivityId) return { success: false, message: 'Stand down from your current gig before you rest up.' }
    const combat = state.combat ??= initialCombatState()
    const maximum = this.maximumHealth(state)
    if (combat.health >= maximum) return { success: false, message: 'You are already running at full health. Save the downtime for when you need it.' }
    const remaining = this.restCooldownRemaining(state, now)
    if (remaining > 0) {
      return { success: false, message: `Your body is still knitting back together: rest again in ${Math.ceil(remaining / 60000)} min. Medkits patch you up without the wait.` }
    }
    this.resetEncounter(state)
    state.activityProgressMs = 0
    const performance = new PerformanceTracker(state)
    performance.combat('damageHealed', maximum - combat.health)
    performance.combat('rests', 1)
    combat.health = maximum
    combat.restReadyAt = now + CombatSimulation.restCooldownMs
    return { success: true, message: `You hole up, patch the leaks and walk out at full health. Next rest in ${CombatSimulation.restCooldownMs / 60000} min.` }
  }

  style(state: PlayerState): CombatStyle {
    const weapon = new WeaponLoadout(state).item
    return weapon?.weapon?.style ?? (weapon?.requirements.some((r) => r.skillId === 'ballistics') ? 'ballistic' :
      weapon?.requirements.some((r) => r.skillId === 'tech_warfare') ? 'tech' : 'melee')
  }

  skillId(state: PlayerState): string { return combatSkillIds[this.style(state)] }

  unlockSkillId(activity: CombatActivityDefinition, state: PlayerState): string {
    return activity.isEncounter ? activity.unlockSkillId : this.skillId(state)
  }

  weaponMatches(activity: CombatActivityDefinition, state: PlayerState): boolean {
    return Boolean(new WeaponLoadout(state).item) || activity.requiredLevel === 1
  }

  private event(state: PlayerState, message: string): void {
    const combat = state.combat ??= initialCombatState()
    combat.events = [...(combat.events ?? []).slice(-5), message]
  }

  private experience(state: PlayerState, summary: SimulationSummary, skillId: string, amount: number, at = state.lastUpdatedAt): void {
    if (amount <= 0) return
    new SkillProgression(state).addExperience(skillId, amount)
    new PetCollection(state, this.petCatalogue).awardPlayerExperience(amount, summary, at)
    summary.experienceGained += amount
    summary.skillExperienceGained ??= {}
    summary.skillExperienceGained[skillId] = (summary.skillExperienceGained[skillId] ?? 0) + amount
    const combat = state.combat ??= initialCombatState()
    combat.experienceBySkill ??= {}
    combat.experienceBySkill[skillId] = (combat.experienceBySkill[skillId] ?? 0) + amount
  }

  awardBoostExperience(state: PlayerState): SimulationSummary {
    const summary: SimulationSummary = {
      elapsedMs: 0, simulatedMs: 0, actionsCompleted: 0, experienceGained: 0,
      currencyGained: 0, currencySpent: 0, itemsAcquired: {}, itemsConsumed: {},
      interruption: 'none', interruptionMessage: null,
    }
    for (const id of ['defence', 'vitality'] as const) {
      const skill = state.skills[id]
      const definition = skillRegistry.get(id)
      if (!skill || !definition) throw new Error(`Missing combat skill: ${id}`)
      if (skill.level < definition.maximumLevel) {
        this.experience(state, summary, id, Math.max(1, Math.floor(SkillProgression.experienceRequired(skill.level) / 100)), state.lastUpdatedAt)
      }
    }
    return summary
  }

  expirePharmaceutical(state: PlayerState, at: number): void {
    if (state.combat?.activePharmaceutical && state.combat.activePharmaceutical.expiresAt <= at) {
      state.combat.activePharmaceutical = null
    }
  }

  private renewPharmaceutical(state: PlayerState, summary: SimulationSummary, at: number): void {
    const combat = state.combat ??= initialCombatState()
    this.expirePharmaceutical(state, at)
    if (combat.activePharmaceutical || !combat.pharmaceuticalId) return
    const item = itemRegistry.get(combat.pharmaceuticalId)
    const inventory = new Inventory(state)
    if (!(item instanceof PharmaceuticalItem)) throw new Error('Selected pharmaceutical is unavailable.')
    if (inventory.get(item.id) === 0) return
    if (inventory.remove(item.id, 1) !== 1) throw new Error('Pharmaceutical changed during renewal.')
    combat.activePharmaceutical = { itemId: item.id, expiresAt: at + item.durationMs }
    summary.itemsConsumed[item.id] = (summary.itemsConsumed[item.id] ?? 0) + 1
    combat.consumablesUsed ??= {}
    combat.consumablesUsed[item.id] = (combat.consumablesUsed[item.id] ?? 0) + 1
    new PerformanceTracker(state).add('itemsConsumed', item.id, 1)
    this.event(state, `${item.name} hits your bloodstream: ${item.durationMs / 1000}s of edge.`)
  }

  predict(activity: CombatActivityDefinition, state: PlayerState, at = state.lastUpdatedAt) {
    const enemy = enemyRegistry.get(activity.enemyId)
    const style = this.style(state)
    const active = state.combat?.activePharmaceutical
    const pharmaceutical = active && active.expiresAt > at ? itemRegistry.get(active.itemId) : undefined
    const effects = pharmaceutical instanceof PharmaceuticalItem ? pharmaceutical.effects : {}
    const matchingWeapon = this.weaponMatches(activity, state)
    const equipment = this.equipped(state).filter((item) => item.slot !== 'weapon' || matchingWeapon)
    const bonus = (key: 'minimumDamage' | 'maximumDamage' | 'accuracy' | 'mitigation') =>
      equipment.reduce((sum, item) => sum + (item.combatStats[key] ?? 0), 0)
    const level = state.skills[combatSkillIds[style]]?.level ?? 1
    const resistance = enemy?.profile.resistances?.[style] ?? 0
    const matchup = enemy ? CombatRules.matchup(style, enemy.style) : 'neutral'
    const powerMultiplier = CombatRules.powerMultiplier(matchup) * (1 + (effects.damagePercent ?? 0) / 100)
    const weapon = equipment.find((item) => item.slot === 'weapon')
    const targetDefence = enemy?.profile.defenceRatings?.[style] ?? 0
    const attackRating = 20 + level * 2
    const targetArmour = enemy?.profile.armour?.[style] ?? 0
    const effectiveArmour = CombatRules.effectiveArmour(targetArmour, weapon?.weapon?.armourPenetrationPercent ?? 0)
    const rawMinimumDamage = Math.floor(2 + Math.floor(level / 10) + bonus('minimumDamage'))
    const rawMaximumDamage = Math.max(rawMinimumDamage, Math.floor(4 + Math.floor(level / 5) + bonus('maximumDamage')))
    const minimumDamage = CombatRules.damage(rawMinimumDamage, powerMultiplier, effectiveArmour, resistance, false)
    const maximumDamage = CombatRules.damage(rawMaximumDamage, powerMultiplier, effectiveArmour, resistance, false)
    const criticalMinimumDamage = CombatRules.damage(rawMinimumDamage, powerMultiplier, effectiveArmour, resistance, true)
    const criticalMaximumDamage = CombatRules.damage(rawMaximumDamage, powerMultiplier, effectiveArmour, resistance, true)
    const mitigation = (bonus('mitigation') + Math.floor(((state.skills.defence?.level ?? 1) - 1) / 10)) *
      (1 - (enemy?.profile.armourPiercingPercent ?? 0) / 100)
    const damageReduction = (effects.damageReductionPercent ?? 0) / 100
    const enemyMaximumDamage = enemy ? Math.floor(Math.max(0, enemy.statistics.maximumDamage - mitigation) * (1 - damageReduction)) : 0
    const evasion = Math.min(0.75, equipment.reduce((sum, item) => sum + (item.combatStats.evasion ?? 0), 0) +
      Math.max(0, (state.skills.defence?.level ?? 1) - 1) * 0.001 + (effects.evasionPercent ?? 0) / 100)
    const enemyAccuracy = Math.max(0.05, (enemy?.statistics.accuracy ?? 0) - evasion)
    const weaponAccuracy = equipment.find((item) => item.slot === 'weapon')?.combatStats.accuracy ?? 0.75
    const accuracyBonus = equipment.filter((item) => item.slot !== 'weapon')
      .reduce((total, item) => total + (item.combatStats.accuracy ?? 0), 0)
    const baseAccuracy = Math.max(0.05, Math.min(0.95, weaponAccuracy + accuracyBonus + (effects.accuracyPercent ?? 0) / 100 - (enemy?.statistics.evasion ?? 0)))
    const accuracy = CombatRules.hitChance(baseAccuracy, attackRating, targetDefence, matchup)
    const attackIntervalMs = new ActivityModifiers(this.petCatalogue).resolveDuration(activity, state, at).durationMs
    const expectedDamage = CombatRules.expectedDamage(rawMinimumDamage, rawMaximumDamage, powerMultiplier, effectiveArmour, resistance) * accuracy
    const damagePerSecond = expectedDamage * 1000 / attackIntervalMs
    const risks = [
      ...(!enemy ? ['That target has gone dark.'] : []),
      ...(!matchingWeapon ? ['Slot in a weapon before picking this fight.'] : []),
      ...(enemyMaximumDamage > 0 ? ['They hit back hard enough to flatline you; walking out is not guaranteed.'] : []),
      ...(resistance >= 0.5 ? ['This target shrugs off your weapon style; bring a different loadout.'] : []),
      ...(targetDefence > attackRating ? ['They are hardened against your damage type; expect a lot of misses.'] : []),
      ...(maximumDamage === 0 ? [criticalMaximumDamage > 0 ? 'Only critical hits punch through this plating; bring something heavier.' : 'This plating eats every hit you land; swap your weapon.'] : []),
      ...(state.combat?.healingItemId && this.maximumHealth(state) * (state.combat.healingThresholdPercent ?? 50) / 100 <= enemyMaximumDamage ?
        ['One hit could drop you below your patch threshold before the injector fires. Raise it before fighting.'] : []),
    ]
    return { minimumDamage, maximumDamage, enemyMaximumDamage, accuracy, mitigation, risks, resistance, enemyAccuracy,
      evasion, damageReduction, style, skillId: combatSkillIds[style],
      rawMinimumDamage, rawMaximumDamage, criticalMinimumDamage, criticalMaximumDamage, powerMultiplier,
      targetDefence, targetArmour, effectiveArmour, attackRating, matchup, attackIntervalMs, expectedDamage, damagePerSecond,
      estimatedSeconds: enemy && damagePerSecond > 0 ? enemy.statistics.maximumHealth / damagePerSecond : null }
  }

  private heal(state: PlayerState, summary: SimulationSummary, inventory: Inventory): void {
    const combat = state.combat ??= initialCombatState()
    const healing = combat.healingItemId ? itemRegistry.get(combat.healingItemId) : undefined
    const maximum = this.maximumHealth(state)
    const performance = new PerformanceTracker(state)
    combat.health = Math.min(combat.health, maximum)
    while (combat.health > 0 && combat.health <= maximum * (combat.healingThresholdPercent ?? 50) / 100 && healing instanceof HealingItem && inventory.get(healing.id) > 0) {
      if (!inventory.remove(healing.id, 1)) throw new Error('Selected medical supply changed during healing.')
      summary.itemsConsumed[healing.id] = (summary.itemsConsumed[healing.id] ?? 0) + 1
      combat.consumablesUsed ??= {}
      combat.consumablesUsed[healing.id] = (combat.consumablesUsed[healing.id] ?? 0) + 1
      performance.add('itemsConsumed', healing.id, 1)
      performance.combat('damageHealed', Math.min(healing.healing, maximum - combat.health))
      combat.health = Math.min(maximum, combat.health + healing.healing)
    }
  }

  advance(activity: CombatActivityDefinition, state: PlayerState, remaining: number, summary: SimulationSummary, at: number): number {
    const combat = state.combat ??= initialCombatState()
    const enemy = enemyRegistry.get(activity.enemyId)
    if (!enemy) {
      summary.interruption = 'activity-invalid'
      summary.interruptionMessage = 'That target has gone dark.'
      state.activeActivityId = null
      state.activityStopReason = 'combat'
      this.resetEncounter(state)
      return 0
    }
    if (combat.activityId !== activity.id || combat.enemyId !== enemy.id) {
      this.resetEncounter(state)
      combat.activityId = activity.id
      combat.enemyId = enemy.id
      combat.enemyHealth = enemy.statistics.maximumHealth
      state.activityProgressMs = 0
    }
    if (combat.health <= 0) {
      summary.interruption = 'combat-defeat'
      summary.interruptionMessage = 'Flatlined. Stand down and rest up before you go back in.'
      state.activeActivityId = null
      state.activityStopReason = 'combat'
      this.resetEncounter(state)
      return 0
    }
    const inventory = new Inventory(state)
    this.renewPharmaceutical(state, summary, at)
    this.heal(state, summary, inventory)
    const duration = new ActivityModifiers(this.petCatalogue).resolveDuration(activity, state, at).durationMs
    const step = Math.min(remaining, Math.max(0, duration - state.activityProgressMs),
      Math.max(0, enemy.statistics.attackIntervalMs - combat.enemyAttackProgressMs),
      combat.activePharmaceutical ? combat.activePharmaceutical.expiresAt - at : Infinity)
    state.activityProgressMs += step
    combat.enemyAttackProgressMs += step
    summary.simulatedMs += step
    this.renewPharmaceutical(state, summary, at + step)
    const stats = this.predict(activity, state, at + step)
    const performance = new PerformanceTracker(state)
    if (state.activityProgressMs >= duration) {
      state.activityProgressMs = 0
      new WeaponLoadout(state).spend(summary)
      performance.combat('attacks', 1)
      if (this.rng() < stats.accuracy) {
        const power = stats.rawMinimumDamage + Math.floor(this.rng() * (stats.rawMaximumDamage - stats.rawMinimumDamage + 1))
        const critical = this.rng() < CombatRules.criticalChance
        const damage = Math.min(combat.enemyHealth, CombatRules.damage(power, stats.powerMultiplier, stats.effectiveArmour, stats.resistance,
          critical))
        performance.combat('hits', 1)
        if (critical) performance.combat('criticalHits', 1)
        performance.combat('damageDealt', damage)
        combat.enemyHealth -= damage
        const multiplier = enemy.profile.experienceMultiplier ?? 1
        const experience = damage > 0 ? Math.max(1, Math.round(damage * multiplier * 1.5)) : 0
        this.experience(state, summary, stats.skillId, experience, at + step)
        this.experience(state, summary, 'vitality', damage > 0 ? Math.max(1, Math.round(damage * multiplier * 0.75)) : 0, at + step)
        this.event(state, `${stats.style} strike lands: ${damage} damage, +${experience} ${stats.skillId.replaceAll('_', ' ')} XP.`)
      } else {
        this.event(state, `${stats.style} strike whiffs.`)
      }
      if (combat.enemyHealth <= 0) {
        combat.enemyDefeats ??= {}
        combat.enemyDefeats[enemy.id] = (combat.enemyDefeats[enemy.id] ?? 0) + 1
        if (!inventory.exchange([], activity.guaranteedDrops)) {
          summary.interruption = 'inventory-full'
          summary.interruptionMessage = 'Your stash is full; no room to strip the loot off the body.'
          state.activeActivityId = null
          state.activityStopReason = 'combat'
          this.resetEncounter(state)
          return step
        }
        for (const drop of activity.guaranteedDrops) summary.itemsAcquired[drop.itemId] = (summary.itemsAcquired[drop.itemId] ?? 0) + drop.quantity
        state.skills[stats.skillId].mastery += activity.masteryExperience
        state.activityMastery ??= {}
        state.activityMastery[activity.id] = (state.activityMastery[activity.id] ?? 0) + activity.masteryExperience
        summary.actionsCompleted++
        performance.add('activitiesCompleted', activity.id, 1)
        const pets = new PetCollection(state, this.petCatalogue)
        pets.rollActivityDrops(activity.petDrops, this.rng, at + step, summary)
        combat.victories = (combat.victories ?? 0) + 1
        this.event(state, `${enemy.name} is down. Loot bagged.`)
        this.resetEncounter(state)
        return step
      }
    }
    if (combat.enemyAttackProgressMs >= enemy.statistics.attackIntervalMs) {
      combat.enemyAttackProgressMs = 0
      const hit = this.rng() < stats.enemyAccuracy
      const rawDamage = enemy.statistics.minimumDamage + Math.floor(this.rng() * (enemy.statistics.maximumDamage - enemy.statistics.minimumDamage + 1))
      const incoming = hit ? Math.floor(Math.max(0, rawDamage - stats.mitigation) * (1 - stats.damageReduction)) : 0
      const taken = Math.min(combat.health, incoming)
      const avoided = rawDamage - incoming
      performance.combat('enemyAttacks', 1)
      performance.combat('damageTaken', taken)
      if (hit) performance.combat('damageMitigated', avoided)
      else {
        performance.combat('dodges', 1)
        performance.combat('damageDodged', rawDamage)
      }
      const defenceExperience = Math.round((rawDamage + avoided) * (enemy.profile.experienceMultiplier ?? 1))
      this.experience(state, summary, 'defence', defenceExperience, at + step)
      this.experience(state, summary, 'vitality', Math.round(taken * (enemy.profile.experienceMultiplier ?? 1) / 2), at + step)
      combat.health -= taken
      this.event(state, `${hit ? 'You take a hit' : 'You slip the attack'}: ${taken} damage taken, ${avoided} soaked, +${defenceExperience} Defence XP.`)
      if (combat.health <= 0) {
        combat.defeats++
        summary.interruption = 'combat-defeat'
        summary.interruptionMessage = 'Flatlined. Rest up while off the clock to recover.'
        state.activeActivityId = null
        state.activityStopReason = 'combat'
        state.activityProgressMs = 0
        this.resetEncounter(state)
      } else {
        this.heal(state, summary, inventory)
      }
    }
    return step
  }
}
