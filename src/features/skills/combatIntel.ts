import { enemyRegistry } from '../../content/combat'
import { items } from '../../content/items'
import { CombatSimulation } from '../../domain/CombatSimulation'
import { combatSkillIds } from '../../domain/CombatRules'
import type { CombatActivityDefinition } from '../../domain/CombatActivity'
import { Equipment } from '../../domain/Equipment'
import { EquipmentItem } from '../../domain/EquipmentItem'
import { SkillUnlocks } from '../../domain/SkillUnlocks'
import { WeaponLoadout } from '../../domain/WeaponLoadout'
import { petRegistry } from '../../content/pets'
import { PetProgression } from '../../domain/PetProgression'
import type { PlayerState } from '../../engine/types'

const weapons = Object.values(items).filter((item): item is EquipmentItem =>
  item instanceof EquipmentItem && item.slot === 'weapon' && item.weapon !== undefined)

const recommendationCache = new Map<string, string | null>()

function recommendationCacheKey(activity: CombatActivityDefinition, state: PlayerState,
  prediction: ReturnType<CombatSimulation['predict']>): string {
  const now = state.lastUpdatedAt
  const petModifiers = (state.pets?.ownedIds ?? []).map((id) => {
    const pet = petRegistry.get(id)
    const fed = pet?.feedPolicy.kind === 'none' || state.pets?.activeId === id ||
      (state.pets?.fedUntil[id] ?? 0) > now
    return [id, fed, state.pets?.progress[id]?.level === PetProgression.maximumLevel]
  })
  const activePharmaceutical = state.combat?.activePharmaceutical
  return JSON.stringify([
    activity.id,
    prediction.damagePerSecond,
    Object.entries(state.skills).map(([id, skill]) => [id, skill.level]),
    state.questProgress?.completedIds,
    state.questProgress?.objectives,
    state.equipment,
    state.inventory,
    state.inventoryCapacity,
    state.weaponState,
    state.itemCharges,
    state.gearLeases,
    state.activityMastery,
    petModifiers,
    activePharmaceutical && activePharmaceutical.expiresAt > now ? activePharmaceutical.itemId : null,
  ])
}

function weaponImprovement(activity: CombatActivityDefinition, state: PlayerState,
  prediction: ReturnType<CombatSimulation['predict']>, combat: CombatSimulation): string | null {
  const candidates = new Map<string, EquipmentItem>()
  for (const weapon of weapons) {
    if (!weapon.weapon || weapon.id === state.equipment?.weapon ||
        weapon.requirements.some((requirement) => (state.skills[requirement.skillId]?.level ?? 0) < requirement.level) ||
        (!activity.isEncounter && (state.skills[combatSkillIds[weapon.weapon.style]]?.level ?? 0) < activity.requiredLevel)) continue
    const level = Math.max(1, ...weapon.requirements.map((requirement) => requirement.level))
    const owned = (state.inventory[weapon.id] ?? 0) > 0
    const aboveTarget = level > activity.requiredLevel
    const key = `${weapon.weapon.style}:${weapon.weapon.role ?? weapon.id}:${aboveTarget ? 'next' : 'target'}`
    const previous = candidates.get(key)
    const previousLevel = previous && Math.max(1, ...previous.requirements.map((requirement) => requirement.level))
    if (previousLevel === undefined || (aboveTarget ? level < previousLevel : level > previousLevel)) {
      candidates.set(key, weapon)
    }
    if (owned) candidates.set(weapon.id, weapon)
  }

  const unlocks = new SkillUnlocks(state)
  const equipment = new Equipment(state)
  const options = [...new Set(candidates.values())].flatMap((weapon) => {
    if (!weapon.weapon) return []
    const preview: PlayerState = { ...state, equipment: { ...state.equipment, weapon: weapon.id }, weaponState: null }
    const estimate = combat.predict(activity, preview)
    if (estimate.damagePerSecond < prediction.damagePerSecond * 1.2 ||
        estimate.damagePerSecond - prediction.damagePerSecond < 0.1) return []
    const skillId = combatSkillIds[weapon.weapon.style]
    const unlocked = unlocks.isUnlocked(skillId)
    const equipCheck = equipment.checkEquip(weapon.id)
    const canEquip = unlocked && equipCheck.success
    return [{ weapon, estimate, unlocked, canEquip }]
  }).sort((a, b) => Number(b.canEquip) - Number(a.canEquip) ||
    Number(b.unlocked) - Number(a.unlocked) || b.estimate.damagePerSecond - a.estimate.damagePerSecond)

  const option = options[0]
  if (!option?.weapon.weapon) return null
  const { weapon } = option
  const profile = weapon.weapon
  if (!profile) return null
  const role = profile.role?.split(':')[0].trim().toLowerCase()
  const type = role || profile.style
  const currentProfile = new WeaponLoadout(state).item?.weapon
  const stronger = currentProfile && currentProfile.style === profile.style && currentProfile.role === profile.role ? 'stronger ' : ''
  const article = !stronger && /^[aeiou]/i.test(type) ? 'An' : 'A'
  return `${article} ${stronger}${type} weapon would give you an edge here.`
}

function cachedWeaponImprovement(activity: CombatActivityDefinition, state: PlayerState,
  prediction: ReturnType<CombatSimulation['predict']>, combat: CombatSimulation): string | null {
  const key = recommendationCacheKey(activity, state, prediction)
  if (recommendationCache.has(key)) return recommendationCache.get(key) ?? null
  const recommendation = weaponImprovement(activity, state, prediction, combat)
  if (recommendationCache.size >= 256) {
    const oldest = recommendationCache.keys().next().value
    if (oldest !== undefined) recommendationCache.delete(oldest)
  }
  recommendationCache.set(key, recommendation)
  return recommendation
}

export function combatIntel(activity: CombatActivityDefinition, state: PlayerState,
  prediction: ReturnType<CombatSimulation['predict']>): string {
  const enemy = enemyRegistry.get(activity.enemyId)
  if (!enemy) return 'That target has gone dark.'
  const combat = new CombatSimulation()
  const improvement = cachedWeaponImprovement(activity, state, prediction, combat)
  const withImprovement = (message: string) => improvement ? `${message} ${improvement}` : message
  if (prediction.maximumDamage === 0) {
    const warning = prediction.criticalMaximumDamage > 0
      ? 'Only a lucky strike will get through this armour.'
      : 'Your weapon cannot get through this armour.'
    return improvement ? withImprovement(warning) : `${warning} Bring something heavier.`
  }

  const health = Math.min(state.combat?.health ?? 100, combat.maximumHealth(state))
  if (prediction.enemyMaximumDamage >= health && prediction.enemyMaximumDamage > 0) {
    return withImprovement('One solid hit could flatline you. Patch up or improve your defences.')
  }
  if (state.combat?.healingItemId && !combat.hasReadiedHealing(state)) {
    return withImprovement('Your patch supply is dry. Restock before you go in.')
  }
  if (state.combat?.healingItemId &&
      combat.maximumHealth(state) * (state.combat.healingThresholdPercent ?? 50) / 100 <= prediction.enemyMaximumDamage) {
    return withImprovement('Your injector may kick in too late. Set it to patch you sooner.')
  }
  const weapon = new WeaponLoadout(state).item
  if (!weapon) {
    return improvement ? withImprovement("You're going in barehanded.") : "You're going in barehanded. Bring a weapon."
  }
  if (prediction.resistance >= 0.5 || prediction.targetDefence > prediction.attackRating) {
    return withImprovement('This target is tough against your weapon. A different approach could land better.')
  }
  if (prediction.accuracy < 0.4) {
    return withImprovement('This target will be hard to hit. Sharpen your aim or switch weapons.')
  }
  const weaponLevel = weapon.requirements.find((requirement) => requirement.skillId === combat.skillId(state))?.level
  if (weaponLevel !== undefined && weaponLevel < activity.requiredLevel &&
      (state.skills[combat.unlockSkillId(activity, state)]?.level ?? 0) >= activity.requiredLevel) {
    return improvement ? withImprovement('Your weapon may be outclassed here.') : 'Your weapon may be outclassed here. Bring something stronger.'
  }
  const attacksBeforeDefeat = Math.ceil((prediction.estimatedSeconds ?? Infinity) * 1000 / enemy.statistics.attackIntervalMs)
  if (prediction.enemyMaximumDamage > 0 && attacksBeforeDefeat * prediction.enemyMaximumDamage >= health * 0.6) {
    return withImprovement('This target could wear you down. Bring patches or better protection.')
  }
  if (improvement) return improvement
  return 'Your kit looks ready for this target. Stay sharp.'
}
