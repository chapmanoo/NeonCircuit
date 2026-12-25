import { items } from '../content/items'
import { skills } from '../content/skills'
import { currency } from '../content/currency'
import type { ActivityInterruption, PlayerState } from '../engine/types'
import type { ActivityDefinition } from './Activity'
import { Inventory } from './Inventory'
import { CombatActivityDefinition } from './CombatActivity'
import { CombatSimulation } from './CombatSimulation'
import { HealingItem } from './HealingItem'
import { WeaponLoadout } from './WeaponLoadout'
import { MarketVisitActivity } from './MarketVisitActivity'
import { ProcurementMarket } from './ProcurementMarket'

export interface RequirementCheck {
  reason: ActivityInterruption
  message: string | null
}

export class ActivityRequirements {
  check(activity: ActivityDefinition, state: PlayerState): RequirementCheck {
    const trainingSkill = activity instanceof CombatActivityDefinition ? new CombatSimulation().unlockSkillId(activity, state) : activity.skillId
    const level = state.skills[trainingSkill]?.level ?? 0
    if (level < activity.requiredLevel) {
      return { reason: 'activity-invalid', message: `Clearance denied: ${activity.name} requires ${skills[trainingSkill].name} level ${activity.requiredLevel}.` }
    }
    for (const requirement of activity.requiredSkills) {
      if ((state.skills[requirement.skillId]?.level ?? 0) < requirement.level) {
        return { reason: 'requirements-unmet', message: `Clearance denied: ${activity.name} also requires ${skills[requirement.skillId].name} level ${requirement.level}.` }
      }
    }
    for (const slot of activity.requiredSlots) {
      if (!state.equipment?.[slot]) {
        return { reason: 'requirements-unmet', message: `Slot in a ${slot} before jacking into ${activity.name}.` }
      }
    }
    for (const itemId of activity.requiredEquipment) {
      if (!Object.values(state.equipment ?? {}).includes(itemId)) {
        return { reason: 'requirements-unmet', message: `Slot in ${items[itemId].name} before jacking into ${activity.name}.` }
      }
    }
    const inventory = new Inventory(state)
    if (activity instanceof MarketVisitActivity) return new ProcurementMarket(state).checkVisit(activity)
    if (activity instanceof CombatActivityDefinition) {
      if ((state.combat?.health ?? 100) <= 0) return { reason: 'combat-defeat', message: 'You are flatlined. Rest up while off the clock before heading back in.' }
      const combat = new CombatSimulation()
      if (!combat.weaponMatches(activity, state)) return { reason: 'requirements-unmet', message: 'Slot in a weapon before picking this fight.' }
      const weapon = new WeaponLoadout(state)
      if (!weapon.available) return { reason: 'resources-depleted', message: 'Weapon running on empty: no matching rounds, energy cells or charged spare copy left in your stash.' }
      if (state.combat?.healingItemId && state.combat.health <= combat.maximumHealth(state) * (state.combat.healingThresholdPercent ?? 50) / 100) {
        const healing = items[state.combat.healingItemId]
        if (!(healing instanceof HealingItem)) return { reason: 'requirements-unmet', message: 'Your auto-injector needs a valid medical supply.' }
        if (inventory.get(healing.id) < 1) return { reason: 'resources-depleted', message: `Combat stopped: you are bleeding out and out of ${healing.name}. Restock patches before heading back in.` }
      }
      const profile = weapon.item?.weapon
      const consumed = []
      if (profile?.ammunitionItemId && !weapon.status?.ammunition) {
        consumed.push({ itemId: profile.ammunitionItemId, quantity: Math.min(profile.magazineCapacity ?? 1, inventory.get(profile.ammunitionItemId)) })
      }
      if (profile?.chargeCapacity && !weapon.status?.charges && weapon.item) consumed.push({ itemId: weapon.item.id, quantity: 1 })
      if (!inventory.canExchange(consumed, activity.guaranteedDrops)) return { reason: 'inventory-full', message: 'Clear stash space for the loot before picking this fight.' }
      return { reason: 'none', message: null }
    }
    if (!inventory.hasInputs(activity.inputs)) {
      return { reason: 'resources-depleted', message: `${activity.name} stalled: not enough input materials. Scrounge or craft the listed inputs, then jack back in.` }
    }
    if (state.credits < activity.currencyCost) {
      return { reason: 'resources-depleted', message: `${activity.name} burns ${activity.currencyCost} ${currency.symbol} per action and your wallet is dry. Fence some salvage or run Crypto-mining, then jack back in.` }
    }
    if (!inventory.canExchange(activity.inputs, activity.guaranteedDrops)) {
      return { reason: 'inventory-full', message: `${activity.name} stalled: your stash has no room for the output.` }
    }
    return { reason: 'none', message: null }
  }
}
