import type { CommandResult, PlayerState } from '../engine/types'
import { currency } from '../content/currency'
import { PerformanceTracker } from './PerformanceTracker'

/** Sells additional storage slots at a rising Pulsecoin price. */
export class InventoryExpansion {
  static readonly startingSlots = 24
  static readonly slotsPerPurchase = 6
  static readonly maximumSlots = 240
  readonly maximumCapacity = InventoryExpansion.maximumSlots
  private readonly state: PlayerState

  constructor(state: PlayerState) {
    this.state = state
  }

  get purchases(): number {
    return Math.max(0, Math.round((this.state.inventoryCapacity - InventoryExpansion.startingSlots) / InventoryExpansion.slotsPerPurchase))
  }

  get slotsOnPurchase(): number {
    return Math.min(InventoryExpansion.slotsPerPurchase, Math.max(0, this.maximumCapacity - this.state.inventoryCapacity))
  }

  get cost(): number {
    return Math.ceil(100 * Math.pow(this.purchases + 1, 1.5))
  }

  purchase(): CommandResult {
    if (this.state.inventoryCapacity >= this.maximumCapacity) return { success: false, message: 'Your locker is already as big as the landlord allows.' }
    if (this.state.credits < this.cost) return { success: false, message: `The landlord wants ${this.cost} ${currency.symbol} for more locker space.` }
    this.state.credits -= this.cost
    new PerformanceTracker(this.state).add('currencySpent', 'Locker expansion', this.cost)
    new PerformanceTracker(this.state).add('milestones', 'Locker expansions', 1)
    this.state.inventoryCapacity = Math.min(this.maximumCapacity, this.state.inventoryCapacity + InventoryExpansion.slotsPerPurchase)
    return { success: true, message: `Locker lease extended: storage expanded to ${this.state.inventoryCapacity} slots.` }
  }

  /** Converts a legacy unit-based capacity (100 units + 100 per purchase) into slots, never below slots already in use. */
  static fromLegacyUnits(units: number, usedSlots: number): number {
    const purchases = Math.max(0, Math.round((units - 100) / 100))
    const slots = Math.min(InventoryExpansion.maximumSlots, InventoryExpansion.startingSlots + purchases * InventoryExpansion.slotsPerPurchase)
    return Math.max(slots, usedSlots)
  }
}
