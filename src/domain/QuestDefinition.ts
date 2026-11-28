import { ContentEntity } from './ContentEntity'
import type { EquipmentSlot } from './EquipmentItem'

export type QuestLead =
  | { type: 'activity'; id: string }
  | { type: 'tab'; tab: 'combat' | 'equipment' | 'inventory' | 'skills' | 'lumen-field-guide' }

interface ObjectiveDetails {
  readonly id: string
  readonly label: string
  readonly target: number
  readonly leads: readonly QuestLead[]
}

export type QuestObjective = ObjectiveDetails & (
  | { readonly kind: 'acquire'; readonly itemIds: readonly string[] }
  | { readonly kind: 'activity'; readonly activityIds: readonly string[] }
  | { readonly kind: 'equip'; readonly slot: EquipmentSlot; readonly itemId?: string; readonly minimumLevel?: number }
  | { readonly kind: 'level'; readonly skillIds: readonly string[] }
  | { readonly kind: 'ready'; readonly activityIds: readonly string[] }
)

export interface QuestRewards {
  readonly currency: number
  readonly experience: Readonly<Record<string, number>>
  readonly weaponExperience?: number
  readonly pets?: readonly string[]
}

export class QuestDefinition extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly category: 'tutorial' | 'progression' | 'side'
  readonly prerequisites: readonly string[]
  readonly objectives: readonly QuestObjective[]
  readonly rewards: QuestRewards

  constructor(id: string, name: string, description: string, category: QuestDefinition['category'],
    prerequisites: readonly string[], objectives: readonly QuestObjective[], rewards: QuestRewards) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.category = category
    this.prerequisites = prerequisites
    this.objectives = objectives
    this.rewards = rewards
  }

  override validate(): string[] {
    const errors = super.validate()
    if (![this.rewards.currency, this.rewards.weaponExperience ?? 0, ...Object.values(this.rewards.experience)]
      .every((amount) => Number.isSafeInteger(amount) && amount >= 0)) errors.push(`${this.id}: invalid contract reward`)
    if (this.rewards.pets && new Set(this.rewards.pets).size !== this.rewards.pets.length) errors.push(`${this.id}: duplicate pet reward`)
    if (!this.objectives.length) errors.push(`${this.id}: objectives are required`)
    const ids = new Set<string>()
    for (const objective of this.objectives) {
      if (!objective.id || ids.has(objective.id)) errors.push(`${this.id}: duplicate or empty objective id`)
      ids.add(objective.id)
      if (!objective.label || !Number.isSafeInteger(objective.target) || objective.target < 1) errors.push(`${this.id}: invalid objective`)
      if ((objective.kind === 'equip' || objective.kind === 'ready') && objective.target !== 1) errors.push(`${this.id}: readiness/equipment targets must be one`)
      if (objective.kind === 'equip' && objective.minimumLevel !== undefined &&
        (!Number.isSafeInteger(objective.minimumLevel) || objective.minimumLevel < 1)) errors.push(`${this.id}: invalid equipment tier`)
    }
    return errors
  }
}
