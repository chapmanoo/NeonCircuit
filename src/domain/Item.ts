import { ContentEntity } from './ContentEntity'

export type ItemCategory = 'material' | 'currency' | 'component' | 'equipment' | 'consumable' | 'software' | 'implant'
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'legendary'

export interface ItemProperties {
  readonly category: ItemCategory
  readonly rarity: ItemRarity
  readonly baseValue: number
  readonly stackable: boolean
}

export class Item extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly category: ItemCategory
  readonly rarity: ItemRarity
  readonly baseValue: number
  readonly stackable: boolean

  constructor(
    id: string,
    name: string,
    description: string,
    category: ItemCategory,
    rarity: ItemRarity,
    baseValue: number,
    stackable = true,
  ) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.category = category
    this.rarity = rarity
    this.baseValue = baseValue
    this.stackable = stackable
  }

  get properties(): ItemProperties {
    return {
      category: this.category,
      rarity: this.rarity,
      baseValue: this.baseValue,
      stackable: this.stackable,
    }
  }

  override validate(): string[] {
    const errors = super.validate()
    if (this.baseValue < 0) errors.push(`${this.id}: baseValue cannot be negative`)
    return errors
  }
}
