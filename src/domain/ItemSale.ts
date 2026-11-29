import type { PlayerState } from '../engine/types'
import type { Item } from './Item'
import { Inventory } from './Inventory'
import { PerformanceTracker } from './PerformanceTracker'

export interface SalePreset {
  label: string
  quantity: number
}

/** Prices and bounds a sale of one item type across every stack the player holds. */
export class ItemSale {
  static readonly percentPresets = [25, 50, 75] as const
  readonly item: Item
  private readonly state: PlayerState

  constructor(state: PlayerState, item: Item) {
    this.state = state
    this.item = item
  }

  get owned(): number {
    return new Inventory(this.state).get(this.item.id)
  }

  /** Clamps any requested amount to a whole number between 1 and the total owned (0 when none are held). */
  clamp(quantity: number): number {
    if (this.owned === 0) return 0
    const whole = Number.isFinite(quantity) ? Math.floor(quantity) : 1
    return Math.min(this.owned, Math.max(1, whole))
  }

  value(quantity: number): number {
    return this.item.baseValue * this.clamp(quantity)
  }

  presets(): SalePreset[] {
    const owned = this.owned
    return [
      ...ItemSale.percentPresets.map((percent) => ({ label: `${percent}%`, quantity: this.clamp(owned * percent / 100) })),
      { label: 'All but 1', quantity: Math.max(0, owned - 1) },
      { label: 'All', quantity: owned },
    ]
  }

  sell(quantity: number): number {
    const sold = new Inventory(this.state).remove(this.item.id, this.clamp(quantity))
    this.state.credits += this.item.baseValue * sold
    const performance = new PerformanceTracker(this.state)
    performance.add('itemsSold', this.item.id, sold)
    performance.add('currencyEarned', 'Item sales', this.item.baseValue * sold)
    return sold
  }
}
