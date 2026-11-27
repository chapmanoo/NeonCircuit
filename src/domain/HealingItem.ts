import { Item } from './Item'
import type { ItemRarity } from './Item'

export class HealingItem extends Item {
  readonly healing: number

  constructor(id: string, name: string, description: string, rarity: ItemRarity, baseValue: number, healing: number) {
    super(id, name, description, 'consumable', rarity, baseValue)
    this.healing = healing
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!Number.isSafeInteger(this.healing) || this.healing <= 0) errors.push(`${this.id}: healing must be a positive whole amount`)
    return errors
  }
}
