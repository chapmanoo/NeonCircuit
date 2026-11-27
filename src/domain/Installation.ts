import type { RewardDrop } from './Activity'
import { ContentEntity } from './ContentEntity'

/** Items and Pulsecoin paid together, e.g. to build an installation or service it for a cycle. */
export interface ResourceBundle {
  readonly items: readonly RewardDrop[]
  readonly currency: number
}

/**
 * A passive installation: built once into a bay, then run for long real-time cycles.
 * Each cycle must be paid for (upkeep) and its output collected by hand before the next can start.
 */
export class InstallationDefinition extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly skillId: string
  readonly requiredLevel: number
  readonly cycleMs: number
  readonly setup: ResourceBundle
  readonly upkeep: ResourceBundle
  readonly outputs: readonly RewardDrop[]
  /** Skill XP awarded when a finished cycle is collected. */
  readonly experience: number
  /** Skill XP awarded once, when the installation is built. */
  readonly setupExperience: number

  constructor(
    id: string, name: string, description: string, skillId: string, requiredLevel: number, cycleMs: number,
    setup: ResourceBundle, upkeep: ResourceBundle, outputs: readonly RewardDrop[], experience: number, setupExperience: number,
  ) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.skillId = skillId
    this.requiredLevel = requiredLevel
    this.cycleMs = cycleMs
    this.setup = setup
    this.upkeep = upkeep
    this.outputs = outputs
    this.experience = experience
    this.setupExperience = setupExperience
  }

  get cycleHours(): number {
    return this.cycleMs / 3_600_000
  }

  /** Output quantities improve by 2% per skill level above the requirement (rounded down, never below the base). */
  yieldFor(level: number): RewardDrop[] {
    const multiplier = 1 + Math.max(0, level - this.requiredLevel) * 0.02
    return this.outputs.map((drop) => ({ itemId: drop.itemId, quantity: Math.floor(drop.quantity * multiplier) }))
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!Number.isSafeInteger(this.requiredLevel) || this.requiredLevel < 1) errors.push(`${this.id}: requiredLevel must be a positive whole number`)
    if (!Number.isSafeInteger(this.cycleMs) || this.cycleMs < 60_000) errors.push(`${this.id}: cycles must last at least one minute`)
    if (!this.outputs.length) errors.push(`${this.id}: installations must produce output`)
    for (const bundle of [this.setup, this.upkeep]) {
      if (!Number.isSafeInteger(bundle.currency) || bundle.currency < 0) errors.push(`${this.id}: currency costs must be non-negative whole numbers`)
    }
    if (this.upkeep.currency + this.upkeep.items.length === 0) errors.push(`${this.id}: installations require upkeep`)
    for (const drop of [...this.setup.items, ...this.upkeep.items, ...this.outputs]) {
      if (!Number.isSafeInteger(drop.quantity) || drop.quantity < 1) errors.push(`${this.id}: item quantities must be positive whole numbers`)
    }
    if (![this.experience, this.setupExperience].every((xp) => Number.isSafeInteger(xp) && xp >= 0)) errors.push(`${this.id}: experience must be a non-negative whole number`)
    return errors
  }
}
