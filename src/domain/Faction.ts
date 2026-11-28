import { ContentEntity } from './ContentEntity'

export interface FactionUnlockRequirement {
  readonly skillId: string
  readonly level: number
}

export interface FactionTier {
  readonly id: string
  readonly name: string
  readonly requiredReputation: number
  readonly completionCycleHours: number
}

export interface FactionContractRequirement {
  readonly itemId: string
  readonly quantity: number
}

export class FactionDefinition extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly unlockRequirements: readonly FactionUnlockRequirement[]
  readonly tiers: readonly FactionTier[]

  constructor(
    id: string,
    name: string,
    description: string,
    unlockRequirements: readonly FactionUnlockRequirement[],
    tiers: readonly FactionTier[],
  ) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.unlockRequirements = unlockRequirements
    this.tiers = tiers
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!this.unlockRequirements.length) errors.push(`${this.id}: unlock requirements are required`)
    if (!this.tiers.length) errors.push(`${this.id}: reputation tiers are required`)
    let previous = -1
    let previousCycle = Number.POSITIVE_INFINITY
    const tierIds = new Set<string>()
    for (const tier of this.tiers) {
      if (tierIds.has(tier.id) || !tier.id || !tier.name.trim()) errors.push(`${this.id}: invalid reputation tier`)
      tierIds.add(tier.id)
      if (!Number.isSafeInteger(tier.requiredReputation) || tier.requiredReputation <= previous) {
        errors.push(`${this.id}: reputation tiers must use positive ascending thresholds`)
      }
      previous = tier.requiredReputation
      if (!Number.isSafeInteger(tier.completionCycleHours) || !Number.isSafeInteger(tier.completionCycleHours * 3600000) ||
        tier.completionCycleHours < 1 ||
        tier.completionCycleHours > previousCycle) errors.push(`${this.id}: invalid completion cycle`)
      previousCycle = tier.completionCycleHours
    }
    return errors
  }
}

export class FactionContractDefinition extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly factionId: string
  readonly minimumTier: number
  readonly requirements: readonly FactionContractRequirement[]
  readonly currencyReward: number
  readonly reputationReward: number

  constructor(
    id: string,
    name: string,
    description: string,
    factionId: string,
    minimumTier: number,
    requirements: readonly FactionContractRequirement[],
    currencyReward: number,
    reputationReward: number,
  ) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.factionId = factionId
    this.minimumTier = minimumTier
    this.requirements = requirements
    this.currencyReward = currencyReward
    this.reputationReward = reputationReward
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!Number.isInteger(this.minimumTier) || this.minimumTier < 0) errors.push(`${this.id}: invalid minimum tier`)
    if (!this.requirements.length) errors.push(`${this.id}: item requirements are required`)
    if (!this.requirements.every((entry) => entry.itemId && Number.isSafeInteger(entry.quantity) && entry.quantity > 0)) {
      errors.push(`${this.id}: invalid item requirement`)
    }
    if (!Number.isSafeInteger(this.currencyReward) || this.currencyReward < 0 ||
      !Number.isSafeInteger(this.reputationReward) || this.reputationReward < 1) {
      errors.push(`${this.id}: invalid rewards`)
    }
    return errors
  }
}
