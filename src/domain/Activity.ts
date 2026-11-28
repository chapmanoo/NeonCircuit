import { ContentEntity } from './ContentEntity'
import type { SkillCategory, SkillRequirement } from './Skill'
import type { EquipmentSlot } from './EquipmentItem'

export interface RewardDrop {
  readonly itemId: string
  readonly quantity: number
}

export interface RareDrop extends RewardDrop {
  readonly chance: number
}

export interface RarePetDrop {
  readonly petId: string
  readonly chance: number
}

export interface ActivityMasteryBonus {
  readonly requiredExperience: number
  readonly durationReductionPercent: number
  readonly targetCategories: readonly SkillCategory[]
}

export interface ActivityCosts {
  readonly items?: readonly RewardDrop[]
  readonly currency?: number
  readonly equipment?: readonly string[]
  readonly skills?: readonly SkillRequirement[]
  readonly slots?: readonly EquipmentSlot[]
}

export class ActivityDefinition extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly skillId: string
  readonly requiredLevel: number
  readonly durationMs: number
  readonly experience: number
  readonly masteryExperience: number
  readonly guaranteedDrops: readonly RewardDrop[]
  readonly rareDrops: readonly RareDrop[]
  readonly currencyReward: number
  readonly masteryBonuses: readonly ActivityMasteryBonus[]
  readonly petDrops: readonly RarePetDrop[]
  readonly inputs: readonly RewardDrop[]
  readonly currencyCost: number
  readonly requiredEquipment: readonly string[]
  readonly requiredSkills: readonly SkillRequirement[]
  readonly requiredSlots: readonly EquipmentSlot[]

  constructor(
    id: string,
    name: string,
    description: string,
    skillId: string,
    requiredLevel: number,
    durationMs: number,
    experience: number,
    masteryExperience: number,
    guaranteedDrops: readonly RewardDrop[],
    rareDrops: readonly RareDrop[] = [],
    currencyReward = 0,
    masteryBonuses: readonly ActivityMasteryBonus[] = [],
    costs: ActivityCosts = {},
    petDrops: readonly RarePetDrop[] = [],
  ) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.skillId = skillId
    this.requiredLevel = requiredLevel
    this.durationMs = durationMs
    this.experience = experience
    this.masteryExperience = masteryExperience
    this.guaranteedDrops = guaranteedDrops
    this.rareDrops = rareDrops
    this.currencyReward = currencyReward
    this.masteryBonuses = masteryBonuses
    this.petDrops = petDrops
    this.inputs = costs.items ?? []
    this.currencyCost = costs.currency ?? 0
    this.requiredEquipment = costs.equipment ?? []
    this.requiredSkills = costs.skills ?? []
    this.requiredSlots = costs.slots ?? []
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!Number.isSafeInteger(this.requiredLevel) || this.requiredLevel < 1) errors.push(`${this.id}: requiredLevel must be positive`)
    if (!Number.isFinite(this.durationMs) || this.durationMs <= 0) errors.push(`${this.id}: durationMs must be positive`)
    if (this.experience < 0) errors.push(`${this.id}: experience cannot be negative`)
    if (!Number.isSafeInteger(this.currencyReward) || this.currencyReward < 0) {
      errors.push(`${this.id}: currencyReward must be a non-negative safe integer`)
    }
    if (!Number.isSafeInteger(this.currencyCost) || this.currencyCost < 0) {
      errors.push(`${this.id}: currencyCost must be a non-negative safe integer`)
    }
    for (const input of this.inputs) {
      if (!Number.isSafeInteger(input.quantity) || input.quantity < 1) {
        errors.push(`${this.id}: input quantity must be a positive safe integer`)
      }
      for (const requirement of this.requiredSkills) {
        if (!Number.isSafeInteger(requirement.level) || requirement.level < 1) errors.push(`${this.id}: invalid supporting skill level`)
      }
    }
    for (const bonus of this.masteryBonuses) {
      if (!Number.isFinite(bonus.requiredExperience) || bonus.requiredExperience < 1) {
        errors.push(`${this.id}: mastery threshold must be positive`)
      }
      if (!Number.isFinite(bonus.durationReductionPercent) || bonus.durationReductionPercent <= 0 || bonus.durationReductionPercent >= 100) {
        errors.push(`${this.id}: mastery duration reduction must be between 0 and 100`)
      }
    }
    for (const drop of this.guaranteedDrops) {
      if (!Number.isSafeInteger(drop.quantity) || drop.quantity < 1) errors.push(`${this.id}: guaranteed quantity must be positive`)
    }
    for (const drop of this.rareDrops) {
      if (drop.chance < 0 || drop.chance > 1) errors.push(`${this.id}: invalid rare drop chance`)
      if (!Number.isSafeInteger(drop.quantity) || drop.quantity < 1) errors.push(`${this.id}: rare quantity must be positive`)
    }
    for (const drop of this.petDrops) {
      if (!Number.isFinite(drop.chance) || drop.chance < 0 || drop.chance > 1) errors.push(`${this.id}: invalid rare pet drop chance`)
    }
    return errors
  }
}
