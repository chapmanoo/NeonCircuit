import { Item } from './Item'
import type { ItemRarity } from './Item'

export interface PharmaceuticalEffects {
  readonly damagePercent?: number
  readonly accuracyPercent?: number
  readonly evasionPercent?: number
  readonly damageReductionPercent?: number
}

export class PharmaceuticalItem extends Item {
  readonly durationMs: number
  readonly effects: PharmaceuticalEffects

  constructor(id: string, name: string, description: string, rarity: ItemRarity, value: number,
    durationMs: number, effects: PharmaceuticalEffects) {
    super(id, name, description, 'consumable', rarity, value)
    this.durationMs = durationMs
    this.effects = effects
  }

  get effectDescriptions(): string[] {
    return Object.entries(this.effects).map(([effect, value]) => `${effect.replace('Percent', '')} +${value}${effect === 'accuracyPercent' || effect === 'evasionPercent' ? ' percentage points' : '%'}`)
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!Number.isSafeInteger(this.durationMs) || this.durationMs <= 0) errors.push(`${this.id}: invalid pharmaceutical duration`)
    for (const value of Object.values(this.effects)) {
      if (!Number.isFinite(value) || value < 0 || value > 75) errors.push(`${this.id}: invalid pharmaceutical effect`)
    }
    return errors
  }
}
