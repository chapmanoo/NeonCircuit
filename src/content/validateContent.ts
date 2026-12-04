import { itemRegistry } from './items'
import { activityRegistry } from './activities'
import { skillRegistry } from './skills'
import { EquipmentItem } from '../domain/EquipmentItem'
import { equipmentSlots } from '../domain/EquipmentItem'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { enemyRegistry } from './combat'
import { validateQuests } from './quests'
import { iconRegistry } from './icons'
import { sceneRegistry } from './scenes'
import { combatSceneId, idleSceneId, skillSceneId } from '../domain/ActionSceneDirector'
import { ArbitrageAudit } from '../domain/Market'
import { installationRegistry } from './installations'
import { petRegistry } from './pets'
import { npcRegistry } from './npcs'
import { factionContractRegistry, factionRegistry } from './factions'
import { SkillUnlocks } from '../domain/SkillUnlocks'

export function validateContent(): string[] {
  const errors: string[] = []
  for (const npc of npcRegistry.all()) errors.push(...npc.validate())
  for (const icon of iconRegistry.all()) errors.push(...icon.validate())
  for (const scene of sceneRegistry.all()) errors.push(...scene.validate())
  for (const id of [idleSceneId, combatSceneId('melee'), combatSceneId('ballistic'), combatSceneId('tech')]) {
    if (!sceneRegistry.has(id)) errors.push(`missing action scene ${id}`)
  }
  for (const enemy of enemyRegistry.all()) if (!iconRegistry.has(`enemy:${enemy.id}`)) errors.push(`${enemy.id}: missing enemy artwork`)
  for (const skill of skillRegistry.all()) errors.push(...skill.validate())
  for (const enemy of enemyRegistry.all()) errors.push(...enemy.validate())
  for (const item of itemRegistry.all()) {
    errors.push(...item.validate())
    if (item instanceof EquipmentItem) {
      if (item.weapon?.ammunitionItemId && !itemRegistry.has(item.weapon.ammunitionItemId)) errors.push(`${item.id}: unknown weapon ammunition`)
      for (const requirement of item.requirements) {
        const skill = skillRegistry.get(requirement.skillId)
        if (!skill || requirement.level > skill.maximumLevel) errors.push(`${item.id}: impossible equipment skill requirement`)
      }
      for (const modifier of item.modifiers) {
        if (!skillRegistry.has(modifier.skillId)) errors.push(`${item.id}: unknown modifier skill ${modifier.skillId}`)
      }
    }
  }

  for (const activity of activityRegistry.all()) {
    errors.push(...activity.validate())
    if (!skillRegistry.has(activity.skillId)) {
      errors.push(`${activity.id}: unknown skill ${activity.skillId}`)
    }
    if (activity.requiredLevel > (skillRegistry.get(activity.skillId)?.maximumLevel ?? 0)) {
      errors.push(`${activity.id}: impossible required level`)
    }
    for (const requirement of activity.requiredSkills) {
      const skill = skillRegistry.get(requirement.skillId)
      if (!skill || requirement.level > skill.maximumLevel) errors.push(`${activity.id}: impossible supporting skill requirement`)
    }
    for (const slot of activity.requiredSlots) {
      if (!equipmentSlots.includes(slot)) errors.push(`${activity.id}: unknown required slot ${slot}`)
    }
    if (activity instanceof CombatActivityDefinition) {
      if (!enemyRegistry.has(activity.enemyId)) errors.push(`${activity.id}: unknown enemy ${activity.enemyId}`)
      if (skillRegistry.get(activity.skillId)?.category !== 'combat') errors.push(`${activity.id}: combat activity requires a combat skill`)
      const unlockSkill = skillRegistry.get(activity.unlockSkillId)
      if (unlockSkill?.category !== 'combat' || activity.requiredLevel > unlockSkill.maximumLevel) {
        errors.push(`${activity.id}: invalid combat unlock skill or level`)
      }
    } else if (!sceneRegistry.has(skillSceneId(activity.skillId))) {
      errors.push(`${activity.id}: missing action scene for ${activity.skillId}`)
    }
    if (!(activity instanceof CombatActivityDefinition) && skillRegistry.get(activity.skillId)?.category === 'combat') {
      errors.push(`${activity.id}: combat skills require combat activity definitions`)
    }
    for (const drop of [...activity.inputs, ...activity.guaranteedDrops, ...activity.rareDrops]) {
      if (!itemRegistry.has(drop.itemId)) {
        errors.push(`${activity.id}: unknown item ${drop.itemId}`)
      }
    }
    for (const drop of activity.petDrops) {
      if (!petRegistry.has(drop.petId)) errors.push(`${activity.id}: unknown rare pet ${drop.petId}`)
      if (petRegistry.get(drop.petId)?.mergeFrom.length) errors.push(`${activity.id}: merged pets cannot be drops`)
    }
    for (const id of activity.requiredEquipment) {
      if (!(itemRegistry.get(id) instanceof EquipmentItem)) errors.push(`${activity.id}: invalid required equipment ${id}`)
    }
  }
  for (const finding of new ArbitrageAudit(activityRegistry.all(), itemRegistry).findings()) {
    errors.push(`${finding.activityId}: PLS arbitrage loop (spends ${finding.spent.toFixed(1)}, returns ${finding.returned.toFixed(1)})`)
  }
  for (const installation of installationRegistry.all()) {
    errors.push(...installation.validate())
    const skill = skillRegistry.get(installation.skillId)
    if (skill?.category !== 'passive') errors.push(`${installation.id}: installations require a passive skill`)
    if (installation.requiredLevel > (skill?.maximumLevel ?? 0)) errors.push(`${installation.id}: impossible required level`)
    if (!iconRegistry.has(`installation:${installation.id}`)) errors.push(`${installation.id}: missing installation artwork`)
    for (const drop of [...installation.setup.items, ...installation.upkeep.items, ...installation.outputs]) {
      if (!itemRegistry.has(drop.itemId)) errors.push(`${installation.id}: unknown item ${drop.itemId}`)
    }
  }
  for (const pet of petRegistry.all()) {
    errors.push(...pet.validate())
    if (pet.feedPolicy.kind === 'fixed' && !itemRegistry.has(pet.feedPolicy.itemId)) {
      errors.push(`${pet.id}: unknown feed item ${pet.feedPolicy.itemId}`)
    }
    for (const modifier of pet.modifiers) {
      if (!skillRegistry.has(modifier.skillId)) errors.push(`${pet.id}: unknown modifier skill ${modifier.skillId}`)
    }
    for (const id of pet.mergeFrom) {
      const ingredient = petRegistry.get(id)
      if (!ingredient || ingredient.mergeFrom.length) errors.push(`${pet.id}: invalid merge ingredient ${id}`)
    }
    if (!iconRegistry.has(`pet:${pet.id}`)) errors.push(`${pet.id}: missing pet artwork`)
    for (const palette of pet.palettes) {
      if (!iconRegistry.has(`pet:${pet.id}${palette.id === 'base' ? '' : `:${palette.id}`}`)) {
        errors.push(`${pet.id}: missing ${palette.id} palette artwork`)
      }
    }
  }
  for (const faction of factionRegistry.all()) {
    errors.push(...faction.validate())
    for (const requirement of faction.unlockRequirements) {
      const skill = skillRegistry.get(requirement.skillId)
      if (!skill || !Number.isSafeInteger(requirement.level) || requirement.level < 1 || requirement.level > skill.maximumLevel) {
        errors.push(`${faction.id}: invalid faction unlock requirement`)
      }
    }
  }
  for (const contract of factionContractRegistry.all()) {
    errors.push(...contract.validate())
    if (!factionRegistry.has(contract.factionId)) errors.push(`${contract.id}: unknown faction ${contract.factionId}`)
    const faction = factionRegistry.get(contract.factionId)
    if (faction && contract.minimumTier >= faction.tiers.length) errors.push(`${contract.id}: minimum faction tier is out of range`)
    for (const requirement of contract.requirements) {
      if (!itemRegistry.has(requirement.itemId)) errors.push(`${contract.id}: unknown item ${requirement.itemId}`)
    }
    if (contract.requirements.every((requirement) => itemRegistry.has(requirement.itemId))) {
      const fenceValue = contract.requirements.reduce((sum, requirement) =>
        sum + itemRegistry.get(requirement.itemId)!.baseValue * requirement.quantity, 0)
      if (contract.currencyReward <= fenceValue) errors.push(`${contract.id}: faction reward must exceed fence value`)
    }
  }
  return [...errors, ...validateQuests(), ...SkillUnlocks.validate()]
}
